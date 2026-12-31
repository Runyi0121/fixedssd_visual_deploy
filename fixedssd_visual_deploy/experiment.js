// jsPsych 7 adaptation of SimpleStoppingFixedSSDs.es (Patrick Bissett).
// Experiment Factory Deploy or the preview page initializes jsPsych and runs this timeline.
//
// Flow (SessionProc):
//   instructions -> go-only practice (12) -> stop-signal practice (12, SSD 250)
//   -> 24 main blocks of 100 (1872 go / 528 stop overall, SSDs 0-500 in 50 ms steps)
//   -> finish screen (participant presses Enter)
//
// Trial timing (identical for go and stop trials):
//   fixation "+" 500 ms -> shape 850 ms -> blank ITI 1000 ms
//   response window = 1850 ms from shape onset; first key only; never ends the trial early.
// Stop trials: a star outline appears SSD ms after shape onset for 500 ms. Any key
// press during the trial (fixation, shape or ITI) counts as a failed stop.

const expID = 'fixedssd_visual_deploy';
// Resolve assets against this script's URL, including Deploy's repository and commit path.
const STIMULI_URL = new URL('images/', document.currentScript.src).href;

// ---------------------------------------------------------------------------
// Parameters (E-Prime timings and practice; expanded main task)
// ---------------------------------------------------------------------------
const FIXATION_MS = 500;
const TARGET_MS = 850;
const RESPONSE_WINDOW_MS = 1850; // Target TimeLimit; covers shape + ITI
const GET_READY_MS = 3000;
const REST_MS = 60000;
const KEY_RESPONSE_LIMIT_MS = 90000;
const EXIT_MESSAGE_MS = 15000;
const STOP_CUE_MS = 500;

const GO_PRACTICE_REPS = 3; // PracTrialList: 4 shapes x weight 3 = 12
const SS_PRACTICE_GO = 8; // SSPracTrialChoiceList weights
const SS_PRACTICE_STOP = 4;
const PRACTICE_SSD = 250; // PracToneSetup
const PRACTICE_RETRY_ACCURACY = 0.60;
const PRACTICE_EXIT_ACCURACY = 0.70;
const MAIN_EXIT_GO_ACCURACY = 0.75;
const ACKNOWLEDGMENT_TEXT = 'I understand that this task is repetitive, may be tiring, and is expected to take approximately two hours.';
const ACKNOWLEDGMENT_THRESHOLD = 0.80;

function acknowledgmentSimilarity(response) {
  const target = ACKNOWLEDGMENT_TEXT.toLowerCase().trim().replace(/\s+/g, ' ');
  const typed = String(response).toLowerCase().trim().replace(/\s+/g, ' ');
  let previous = Array.from({ length: typed.length + 1 }, (_, index) => index);

  for (let targetIndex = 1; targetIndex <= target.length; targetIndex++) {
    const current = [targetIndex];
    for (let typedIndex = 1; typedIndex <= typed.length; typedIndex++) {
      current[typedIndex] = Math.min(
        previous[typedIndex] + 1,
        current[typedIndex - 1] + 1,
        previous[typedIndex - 1] + (target[targetIndex - 1] === typed[typedIndex - 1] ? 0 : 1)
      );
    }
    previous = current;
  }

  return Math.max(0, 1 - previous[typed.length] / target.length);
}

// Main-block guidance thresholds.
const LOW_GO_ACCURACY = 0.90;
const SLOW_GO_RT_MS = 750;

const INACTIVITY_EXIT_MESSAGE = 'We are unable to continue because we did not receive a response within the allotted time. Thank you for your time and participation.';
const PERFORMANCE_EXIT_MESSAGE = 'We are unable to continue because the task performance requirement was not met. Thank you for your time and participation.';

const N_MAIN_BLOCKS = 24;
const MAIN_TRIALS_PER_BLOCK = 100;
const MAIN_SSDS = Array.from({ length: 11 }, (_, i) => i * 50); // 0, 50, ..., 500 ms
const MAIN_STOPS_PER_SSD_PER_BLOCK = 2;
const MAIN_GO_PER_BLOCK = MAIN_TRIALS_PER_BLOCK - MAIN_SSDS.length * MAIN_STOPS_PER_SSD_PER_BLOCK;

const SHAPES = ['triangle', 'square', 'circle', 'rhombus'];

// ---------------------------------------------------------------------------
// Response mapping (ResponseSetup inline): counterbalanced by subject number mod 6
// ---------------------------------------------------------------------------
const MAPPINGS = {
  1: { triangle: 'z', circle: 'z', square: 'm', rhombus: 'm' },
  2: { triangle: 'z', circle: 'm', square: 'z', rhombus: 'm' },
  3: { triangle: 'z', circle: 'm', square: 'm', rhombus: 'z' },
  4: { triangle: 'm', circle: 'z', square: 'z', rhombus: 'm' },
  5: { triangle: 'm', circle: 'z', square: 'm', rhombus: 'z' },
  0: { triangle: 'm', circle: 'm', square: 'z', rhombus: 'z' },
};

let keyMap = null;

function readAssignmentNumber(value) {
  if (value == null || String(value).trim() === '') return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number : null;
}

function setResponseMapping() {
  // Hosted Prolific runs use the group assigned by Deploy. Test links can supply
  // a subject number, and an unassigned battery preview uses group 0.
  const assignedGroup = readAssignmentNumber(window.efVars?.group_index);
  const subject = assignedGroup === null
    ? readAssignmentNumber(jsPsych.data.getURLVariable('subject'))
    : null;
  const session = subject === null
    ? null
    : readAssignmentNumber(jsPsych.data.getURLVariable('session'));
  const groupIndex = (assignedGroup ?? subject ?? 0) % 6;
  keyMap = MAPPINGS[groupIndex];
  jsPsych.data.addProperties({
    subject_number: subject, session_number: session, group_index: groupIndex,
  });
}

// ---------------------------------------------------------------------------
// Stimuli
// ---------------------------------------------------------------------------
// Vector shapes preserve their edges at every display scale.
const imagePath = (shape) => `${STIMULI_URL}${shape}.svg`;
const shapeHTML = (shape) => `<img class="shape shape-${shape}" src="${imagePath(shape)}">`;

const inst = (text) => `<div class="inst">${text.replace(/\n/g, '<br>')}</div>`;

// ---------------------------------------------------------------------------
// Trial lists
// ---------------------------------------------------------------------------
const randomShape = () => jsPsych.randomization.sampleWithReplacement(SHAPES, 1)[0];

// Go practice: each shape 3 times, random order (PracTrialList, Order=random).
function goPracticeTrials() {
  return jsPsych.randomization.repeat(SHAPES, GO_PRACTICE_REPS).map((shape) => ({
    shape, isStop: false, ssd: null,
  }));
}

// Stop practice: 8 go + 4 stop in random order; shapes drawn with replacement.
function stopPracticeTrials() {
  const types = jsPsych.randomization.shuffle([
    ...Array(SS_PRACTICE_GO).fill(false),
    ...Array(SS_PRACTICE_STOP).fill(true),
  ]);
  return types.map((isStop) => ({
    shape: randomShape(), isStop, ssd: isStop ? PRACTICE_SSD : null,
  }));
}

// Each 100-trial block has 78 go trials and two stops at each of the 11 SSDs.
// Across 24 blocks, this gives 1872 go trials and 48 stops per SSD.
function mainBlocks() {
  const blocks = [];
  for (let b = 0; b < N_MAIN_BLOCKS; b++) {
    const go = Array.from({ length: MAIN_GO_PER_BLOCK }, () => ({
      shape: randomShape(), isStop: false, ssd: null,
    }));
    const stop = MAIN_SSDS.flatMap((ssd) => Array.from(
      { length: MAIN_STOPS_PER_SSD_PER_BLOCK },
      () => ({ shape: randomShape(), isStop: true, ssd })
    ));
    blocks.push(jsPsych.randomization.shuffle([...go, ...stop]));
  }
  return blocks;
}

// ---------------------------------------------------------------------------
// Trial procedure (Fixation -> Target -> ITI)
// ---------------------------------------------------------------------------
function makeTrial(spec, blockName, trialNum, blockData) {
  let fixationResponse = null;

  const fixation = {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: '<div class="fixation">+</div>',
    choices: 'ALL_KEYS',
    trial_duration: FIXATION_MS,
    response_ends_trial: false,
    data: { ...blockData, trial_id: 'fixation', block: blockName, exp_id: expID },
    on_finish: (data) => { fixationResponse = data.response; },
  };

  const target = {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: () => shapeHTML(spec.shape) +
      (spec.isStop ? '<div class="stop-cue" hidden aria-hidden="true"></div>' : ''),
    choices: 'ALL_KEYS',
    trial_duration: RESPONSE_WINDOW_MS,
    response_ends_trial: false,
    data: () => ({
      ...blockData,
      trial_id: 'target',
      exp_id: expID,
      block: blockName,
      trial_num: trialNum,
      condition: spec.isStop ? 'stop' : 'go',
      shape: spec.shape,
      correct_response: spec.isStop ? null : keyMap[spec.shape],
      SSD: spec.ssd,
    }),
    on_load: () => {
      const display = jsPsych.getDisplayElement();
      const shape = display.querySelector('.shape');
      jsPsych.pluginAPI.setTimeout(() => { shape.hidden = true; }, TARGET_MS);

      if (!spec.isStop) return;

      // The cue can outlast the shape at the longest SSDs.
      const cue = display.querySelector('.stop-cue');
      if (spec.ssd === 0) {
        cue.hidden = false;
      } else {
        jsPsych.pluginAPI.setTimeout(() => { cue.hidden = false; }, spec.ssd);
      }
      jsPsych.pluginAPI.setTimeout(() => { cue.hidden = true; }, spec.ssd + STOP_CUE_MS);
    },
    on_finish: (data) => {
      if (spec.isStop) {
        // SSChange / PracSSFeedInput: success only if no key at any point in the trial
        data.fixation_response = fixationResponse;
        data.stop_success = data.response === null && fixationResponse === null ? 1 : 0;
        data.acc = data.stop_success;
      } else {
        data.acc = data.response === data.correct_response ? 1 : 0;
      }
    },
  };

  return { timeline: [fixation, target] };
}

function makeBlock(specs, blockName, blockData) {
  return { timeline: specs.map((spec, i) => makeTrial(spec, blockName, i + 1, blockData)) };
}

// ---------------------------------------------------------------------------
// Feedback helpers
// ---------------------------------------------------------------------------
const blockTrials = (blockName) =>
  jsPsych.data.get().filter({ trial_id: 'target', block: blockName });

function meanGoRT(goTrials) {
  const rts = goTrials.filterCustom((trial) => trial.rt !== null);
  return rts.count() > 0 ? rts.select('rt').mean() : null;
}


const practiceTrials = (blockName, attempt) =>
  blockTrials(blockName).filter({ practice_attempt: attempt });

function goAccuracy(trials) {
  const go = trials.filter({ condition: 'go' });
  return go.count() ? go.filter({ acc: 1 }).count() / go.count() : null;
}

const retryPractice = (trials) => {
  const accuracy = goAccuracy(trials);
  return accuracy !== null && accuracy < PRACTICE_RETRY_ACCURACY;
};

function finishPausedExperiment() {
  if (document.fullscreenElement) document.exitFullscreen();
  jsPsych.endExperiment();
  jsPsych.resumeExperiment();
}

function exitAfterCurrentTrial() {
  jsPsych.pauseExperiment();
  window.setTimeout(finishPausedExperiment, 0);
}

function checkForInactivity(data) {
  if (data.response !== null) return;
  data.exit_reason = 'inactivity';
  jsPsych.pauseExperiment();
  jsPsych.getDisplayElement().innerHTML = inst(INACTIVITY_EXIT_MESSAGE);
  window.setTimeout(finishPausedExperiment, EXIT_MESSAGE_MS);
}

// ---------------------------------------------------------------------------
// Screens
// ---------------------------------------------------------------------------
const keyScreen = (html, trialId) => ({
  type: jsPsychHtmlKeyboardResponse,
  stimulus: html,
  choices: 'ALL_KEYS',
  trial_duration: KEY_RESPONSE_LIMIT_MS,
  data: { trial_id: trialId, exp_id: expID },
  on_finish: checkForInactivity,
});

const responseKeyInstructions = () => `
    <p>If the shape is a triangle, press:</p><p>${keyMap.triangle.toUpperCase()}</p>
    <p>If the shape is a circle, press:</p><p>${keyMap.circle.toUpperCase()}</p>
    <p>If the shape is a square, press:</p><p>${keyMap.square.toUpperCase()}</p>
    <p>If the shape is a rhombus (diamond), press:</p><p>${keyMap.rhombus.toUpperCase()}</p>`;

const responseKeyReminder = () => ['z', 'm'].map((key) => {
  const shapes = SHAPES.filter((shape) => keyMap[shape] === key)
    .map((shape) => shape === 'rhombus' ? 'diamond' : shape);
  return `<strong>${key.toUpperCase()}:</strong> ${shapes.join(', ')}`;
}).join(' · ');

const responseMapping = {
  type: jsPsychHtmlKeyboardResponse,
  stimulus: () => `<div class="inst">${responseKeyInstructions()}</div>`,
  choices: 'ALL_KEYS',
  trial_duration: KEY_RESPONSE_LIMIT_MS,
  data: { trial_id: 'response_mapping', exp_id: expID },
  on_finish: checkForInactivity,
};

const practiceFeedback = (blockName, attempt) => ({
  type: jsPsychHtmlKeyboardResponse,
  stimulus: '',
  choices: 'ALL_KEYS',
  trial_duration: KEY_RESPONSE_LIMIT_MS,
  data: { trial_id: 'practice_feedback', block: blockName, exp_id: expID, practice_attempt: attempt },
  on_start: (trial) => {
    const trials = practiceTrials(blockName, attempt);
    const accuracy = goAccuracy(trials);
    trial.data.go_accuracy = accuracy;
    if (attempt === 2 && accuracy !== null && accuracy < PRACTICE_EXIT_ACCURACY) {
      trial.data.exit_reason = `${blockName}_go_accuracy`;
      trial.stimulus = inst(PERFORMANCE_EXIT_MESSAGE);
      trial.choices = 'NO_KEYS';
      trial.trial_duration = EXIT_MESSAGE_MS;
      return;
    }
    const retryMessage = attempt === 1 && retryPractice(trials)
      ? '<p>Press any key to practice again.</p>'
      : '<p>Press any key to continue.</p>';
    trial.stimulus = `<div class="inst feedback">
      <p>${attempt === 1 && retryPractice(trials) ? 'Review the response keys before practicing again.' : 'Practice complete. Respond quickly and accurately to each shape.'}</p>
      ${retryMessage}
    </div>`;
  },
  on_finish: (data) => {
    if (data.exit_reason) exitAfterCurrentTrial();
    else checkForInactivity(data);
  },
});

function practiceBlock(createTrials, blockName) {
  return {
    timeline: [
      makeBlock(createTrials(), blockName, { practice_attempt: 1 }),
      practiceFeedback(blockName, 1),
      {
        timeline: [
          responseMapping,
          makeBlock(createTrials(), blockName, { practice_attempt: 2 }),
          practiceFeedback(blockName, 2),
        ],
        conditional_function: () => retryPractice(practiceTrials(blockName, 1)),
      },
    ],
  };
}

const mainFeedback = (blockName, isFinalBlock) => ({
  type: jsPsychHtmlKeyboardResponse,
  stimulus: '',
  choices: 'ALL_KEYS',
  trial_duration: isFinalBlock ? KEY_RESPONSE_LIMIT_MS : REST_MS,
  data: () => ({ trial_id: 'main_feedback', block: blockName, exp_id: expID }),
  on_start: (trial) => {
    const trials = blockTrials(blockName);
    const go = trials.filter({ condition: 'go' });
    const accuracy = goAccuracy(trials);
    const rt = meanGoRT(go);
    const flags = {
      low_choice_accuracy: accuracy !== null && accuracy < LOW_GO_ACCURACY,
      slow_go_rt: rt !== null && rt > SLOW_GO_RT_MS,
    };
    trial.data.go_accuracy = accuracy;
    trial.data.performance_flags = flags;
    if (accuracy !== null && accuracy < MAIN_EXIT_GO_ACCURACY) {
      trial.data.exit_reason = 'main_go_accuracy';
      trial.stimulus = inst(PERFORMANCE_EXIT_MESSAGE);
      trial.choices = 'NO_KEYS';
      trial.trial_duration = EXIT_MESSAGE_MS;
      return;
    }
    trial.stimulus = `<div class="inst feedback">
      <p>${isFinalBlock ? 'You have completed all 24 blocks.' : 'You may rest for up to 1 minute.'}</p>
      <p>Respond quickly and accurately to each shape. If the star appears, try to stop your response.</p>
      ${flags.low_choice_accuracy ? `<p>Your choice accuracy was low. Review the response keys.<br>${responseKeyReminder()}</p>` : ''}
      ${flags.slow_go_rt ? '<p>Please respond more quickly while staying accurate.</p>' : ''}
      <p>${isFinalBlock ? 'Press any key to continue.' : 'Press any key when ready for the next block.'}</p>
    </div>`;
  },
  on_load: () => {
    if (isFinalBlock || jsPsych.getCurrentTrial().data.exit_reason) return;
    jsPsych.pluginAPI.setTimeout(() => {
      const stimulus = jsPsych.getDisplayElement().querySelector('#jspsych-html-keyboard-response-stimulus');
      if (stimulus) {
        stimulus.innerHTML = inst('The next block will start automatically in 10 seconds. Press any key to start now.');
      }
    }, REST_MS - 10000);
  },
  on_finish: (data) => {
    if (data.exit_reason) exitAfterCurrentTrial();
    else if (isFinalBlock) checkForInactivity(data);
  },
});

const getReady = {
  type: jsPsychHtmlKeyboardResponse,
  stimulus: '<div class="get-ready">GET READY</div>',
  choices: 'NO_KEYS',
  trial_duration: GET_READY_MS,
  data: { trial_id: 'get_ready', exp_id: expID },
};

const getReadyForReal = keyScreen(
  inst('You are done with practice trials.\n\n(Press any key to start the main task)'),
  'get_ready_for_real'
);

// Fullscreen keeps the task display consistent with the auditory version.
const fullscreen = {
  type: jsPsychFullscreen,
  fullscreen_mode: true,
  data: { trial_id: 'fullscreen', exp_id: expID },
};

const exitFullscreen = {
  type: jsPsychFullscreen,
  fullscreen_mode: false,
  data: { trial_id: 'exit_fullscreen', exp_id: expID },
};

// ---------------------------------------------------------------------------
// Session procedure
// ---------------------------------------------------------------------------
var fixedssd_visual_deploy_experiment = [];
var fixedssd_visual_deploy_init = () => {
  const timeline = fixedssd_visual_deploy_experiment;
  let acknowledged = false;
  let quitRequested = false;
  setResponseMapping();

  timeline.push(
    { type: jsPsychPreload, images: SHAPES.map(imagePath), data: { trial_id: 'preload', exp_id: expID } },
    fullscreen
  );

  // Instructions
  timeline.push(
    keyScreen(inst('Welcome to the Experiment!\n\n(Press any key to continue)'), 'inst1'),
    keyScreen(inst('There will be many trials in succession.\n\nEach trial will begin with a small black cross in the middle of the screen. \n\nThe screen will look like this:\n\n(Press any key to continue)'), 'inst2'),
    keyScreen(inst('+\n\n(Press any key to continue)'), 'inst3'),
    keyScreen(inst('Then there will be a display of a single shape. The screen will look like this:\n\n(press any key to continue)'), 'inst4'),
    keyScreen(shapeHTML('triangle'), 'instrucs_triangle'),
    responseMapping,
    keyScreen(inst('You want to respond as quickly and accurately as you can to the shape.\n\nYou can now practice this part of the task. \n\n(press any key to start the practice)'), 'inst5')
  );

  // GoPracticeRunProc
  timeline.push(
    practiceBlock(goPracticeTrials, 'go_practice'),
    keyScreen(inst('You have completed the first section of practice. \n\n(press any key to continue)'), 'transition_to_ss_practice')
  );

  // StopSignalPracticeRunProc
  timeline.push(
    keyScreen(inst('On some trials, a star outline will appear around the shape. If you see the star outline, try to refrain from pressing any key, regardless of which shape was presented.\n\n(press any key to continue)'), 'inst6'),
    keyScreen(inst('It can be difficult to stop because the star may appear around the time you are about to respond. Continue to respond to shapes as quickly and accurately as possible without waiting for the star. If the star appears, do your best to stop your response.\n\n(press any key to continue)'), 'inst7'),
    keyScreen(inst('After each block, you will receive guidance based on your responses in the previous block. Use this guidance to improve your performance. Respond quickly and accurately to each shape, and try to stop if the star appears.\n\n(press any key to review your response keys)'), 'inst8'),
    responseMapping,
    keyScreen(inst('In review:\n\nA black fixation cross indicates the beginning of trial.\n\nPress the key that corresponds to the presented shape.\n\nIf a star outline appears around the shape, try to refrain from responding on that trial.\n\n(Press any key to continue)'), 'inst9'),
    keyScreen(inst('The instructions are now complete.\n\n(Press any key to begin the practice)'), 'inst10'),
    practiceBlock(stopPracticeTrials, 'stop_practice'),
    {
      type: jsPsychSurveyText,
      preamble: `<div class="inst">
        <p>You have completed practice. In the main task, respond to each shape as quickly and accurately as you can. If the star appears, try to stop your response.</p>
        <p>The main task consists of 24 blocks of similar trials and is expected to take approximately two hours. It requires sustained attention and may feel repetitive or tiring. You may rest 1 minute between blocks.</p>
        <p>Type the sentence below to continue, or select “I would like to quit this study.” Your entry must be more than 80% accurate to proceed. Copying and pasting is disabled.</p>
      </div>`,
      questions: [{ prompt: `<strong>${ACKNOWLEDGMENT_TEXT}</strong>`, name: 'acknowledgment' }],
      button_label: 'Submit',
      data: { trial_id: 'duration_acknowledgment', exp_id: expID },
      on_load: () => {
        const display = jsPsych.getDisplayElement();
        const form = display.querySelector('#jspsych-survey-text-form');
        const input = display.querySelector('#input-0');
        const quitButton = document.createElement('button');
        quitButton.type = 'button';
        quitButton.className = 'jspsych-btn acknowledgment-quit';
        quitButton.textContent = 'I would like to quit this study';
        quitButton.addEventListener('click', () => {
          jsPsych.finishTrial({ response: { acknowledgment: input.value }, quit_requested: true });
        });
        form.appendChild(quitButton);
        form.addEventListener('copy', (event) => event.preventDefault());
        form.addEventListener('contextmenu', (event) => event.preventDefault());
        input.addEventListener('paste', (event) => event.preventDefault());
        input.addEventListener('drop', (event) => event.preventDefault());
        input.addEventListener('beforeinput', (event) => {
          if (event.inputType === 'insertFromPaste' || event.inputType === 'insertFromDrop') {
            event.preventDefault();
          }
        });
      },
      on_finish: (data) => {
        quitRequested = data.quit_requested === true;
        data.quit_requested = quitRequested;
        data.acknowledgment_similarity = quitRequested ? null : acknowledgmentSimilarity(data.response.acknowledgment);
        acknowledged = !quitRequested && data.acknowledgment_similarity > ACKNOWLEDGMENT_THRESHOLD;
        data.acknowledged = acknowledged;
        if (quitRequested) data.exit_reason = 'participant_quit';
      },
    }
  );

  const mainTimeline = [getReadyForReal];
  // MainTaskProc x 24
  mainBlocks().forEach((specs, b) => {
    const name = `main_${b + 1}`;
    const isFinalBlock = b === N_MAIN_BLOCKS - 1;
    mainTimeline.push(makeBlock(specs, name), mainFeedback(name, isFinalBlock));
    if (!isFinalBlock) mainTimeline.push(getReady);
  });

  mainTimeline.push(
    {
      type: jsPsychHtmlKeyboardResponse,
      stimulus: inst('Thank you for participating in the experiment! We appreciate your time.'),
      choices: 'NO_KEYS',
      trial_duration: EXIT_MESSAGE_MS,
      data: { trial_id: 'end', exp_id: expID },
    },
    exitFullscreen
  );
  timeline.push(
    { timeline: mainTimeline, conditional_function: () => acknowledged },
    {
      timeline: [
        {
          type: jsPsychHtmlKeyboardResponse,
          stimulus: () => inst(quitRequested
            ? 'You have chosen to end the study. Thank you for your time and participation.'
            : 'We are unable to continue because the acknowledgment did not meet the required accuracy. Thank you for your time and participation.'),
          choices: 'NO_KEYS',
          trial_duration: EXIT_MESSAGE_MS,
          data: () => ({ trial_id: 'acknowledgment_exit', exp_id: expID, exit_reason: quitRequested ? 'participant_quit' : 'acknowledgment_accuracy' }),
        },
        exitFullscreen,
      ],
      conditional_function: () => !acknowledged,
    }
  );
};
