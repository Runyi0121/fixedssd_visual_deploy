// jsPsych 7 adaptation of SimpleStoppingFixedSSDs.es (Patrick Bissett).
// Experiment Factory Deploy or the preview page initializes jsPsych and runs this timeline.
//
// Flow (SessionProc):
//   instructions -> go-only practice (12) -> stop-signal practice (12, SSD 250)
//   -> 10 main blocks of 240 (1872 go / 528 stop overall, SSDs 0-500 in 50 ms steps)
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
const STOP_CUE_MS = 500;

const GO_PRACTICE_REPS = 3; // PracTrialList: 4 shapes x weight 3 = 12
const SS_PRACTICE_GO = 8; // SSPracTrialChoiceList weights
const SS_PRACTICE_STOP = 4;
const PRACTICE_SSD = 250; // PracToneSetup

const N_MAIN_BLOCKS = 10;
const MAIN_TRIALS_PER_BLOCK = 240;
const MAIN_STOP_TOTAL = N_MAIN_BLOCKS * MAIN_TRIALS_PER_BLOCK * 22 / 100; // 22% stop trials
const MAIN_GO_TOTAL = N_MAIN_BLOCKS * MAIN_TRIALS_PER_BLOCK - MAIN_STOP_TOTAL;
const MAIN_SSDS = Array.from({ length: 11 }, (_, i) => i * 50); // 0, 50, ..., 500 ms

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

let subject = null;
let session = null;
let keyMap = null;

function setSubject(subj, sess, assignedGroup = null) {
  subject = subj === null ? null : parseInt(subj, 10);
  session = sess === null ? null : parseInt(sess, 10) || 1;
  const groupIndex = (assignedGroup ?? subject) % 6;
  keyMap = MAPPINGS[groupIndex];
  jsPsych.data.addProperties({
    subject_number: subject, session_number: session, group_index: groupIndex,
  });
}

// ---------------------------------------------------------------------------
// Stimuli
// ---------------------------------------------------------------------------
// Original E-Prime bitmaps (converted losslessly to PNG), shown at native size like
// the E-Prime Image object (Stretch=No).
const imagePath = (shape) => `${STIMULI_URL}${shape}.png`;
const shapeHTML = (shape) => `<img class="shape" src="${imagePath(shape)}">`;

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

// Main task: draw one 2400-trial pool (1872 go / 528 stop) without replacement
// across 10 blocks of 240: 78% go and 22% stop overall. Individual block ratios vary.
// Balance SSDs across the session: 528 stop trials / 11 delays = 48 per SSD.
function mainBlocks() {
  const types = jsPsych.randomization.shuffle([
    ...Array(MAIN_GO_TOTAL).fill(false),
    ...Array(MAIN_STOP_TOTAL).fill(true),
  ]);
  const repetitions = Math.floor(MAIN_STOP_TOTAL / MAIN_SSDS.length);
  const remainder = MAIN_STOP_TOTAL % MAIN_SSDS.length;
  const ssds = jsPsych.randomization.shuffle([
    ...jsPsych.randomization.repeat(MAIN_SSDS, repetitions),
    ...jsPsych.randomization.shuffle(MAIN_SSDS.slice()).slice(0, remainder),
  ]);
  const trials = types.map((isStop) => ({
    shape: randomShape(), isStop, ssd: isStop ? ssds.pop() : null,
  }));
  const blocks = [];
  for (let b = 0; b < N_MAIN_BLOCKS; b++) {
    blocks.push(trials.slice(b * MAIN_TRIALS_PER_BLOCK, (b + 1) * MAIN_TRIALS_PER_BLOCK));
  }
  return blocks;
}

// ---------------------------------------------------------------------------
// Trial procedure (Fixation -> Target -> ITI)
// ---------------------------------------------------------------------------
function makeTrial(spec, blockName, trialNum) {
  let fixationResponse = null;

  const fixation = {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: '<div class="fixation">+</div>',
    choices: 'ALL_KEYS',
    trial_duration: FIXATION_MS,
    response_ends_trial: false,
    data: { trial_id: 'fixation', block: blockName, exp_id: expID },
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

function makeBlock(specs, blockName) {
  return { timeline: specs.map((spec, i) => makeTrial(spec, blockName, i + 1)) };
}

// ---------------------------------------------------------------------------
// Feedback helpers
// ---------------------------------------------------------------------------
const blockTrials = (blockName) =>
  jsPsych.data.get().filter({ trial_id: 'target', block: blockName });

// Mean RT over go trials with a response. (E-Prime divided the RT sum by all go
// trials, so misses counted as RT=0 and pulled the average down.)
function meanGoRT(blockName) {
  const rts = blockTrials(blockName).filter({ condition: 'go' }).filterCustom((t) => t.rt !== null);
  return rts.count() > 0 ? Math.round(rts.select('rt').mean()) : '--';
}

const correctCount = (blockName) => blockTrials(blockName).filter({ acc: 1 }).count();

function goAccuracyPercent(blockName) {
  const go = blockTrials(blockName).filter({ condition: 'go' });
  return go.count() > 0 ? Math.round((go.filter({ acc: 1 }).count() / go.count()) * 100) : 0;
}

// ---------------------------------------------------------------------------
// Screens
// ---------------------------------------------------------------------------
const keyScreen = (html, trialId) => ({
  type: jsPsychHtmlKeyboardResponse,
  stimulus: html,
  choices: 'ALL_KEYS',
  data: { trial_id: trialId, exp_id: expID },
});

const responseMapping = {
  type: jsPsychHtmlKeyboardResponse,
  stimulus: () => `<div class="inst">
    <p>If the shape is a triangle, press:</p><p>${keyMap.triangle.toUpperCase()}</p>
    <p>If the shape is a circle, press:</p><p>${keyMap.circle.toUpperCase()}</p>
    <p>If the shape is a square, press:</p><p>${keyMap.square.toUpperCase()}</p>
    <p>If the shape is a rhombus (diamond), press:</p><p>${keyMap.rhombus.toUpperCase()}</p>
  </div>`,
  choices: 'ALL_KEYS',
  data: { trial_id: 'response_mapping', exp_id: expID },
};

const practiceFeedback = (blockName) => ({
  type: jsPsychHtmlKeyboardResponse,
  stimulus: () => `<div class="inst feedback">
    <p>Your average reaction time in milliseconds was:</p><p>${meanGoRT(blockName)}</p>
    <p>Your total number of correct answers out of 12 was:</p><p>${correctCount(blockName)}</p>
    <p>(Press any key to Continue)</p>
  </div>`,
  choices: 'ALL_KEYS',
  data: { trial_id: 'practice_feedback', block: blockName, exp_id: expID },
});

const mainFeedback = (blockName) => ({
  type: jsPsychHtmlKeyboardResponse,
  stimulus: () => `<div class="inst feedback">
    <p>Please Take a Moment to Rest</p>
    <p>Your average reaction time on go trials in milliseconds was:</p><p>${meanGoRT(blockName)}</p>
    <p>Your percent accuracy on go trials was approximately:</p><p>${goAccuracyPercent(blockName)}</p>
    <p>Press any key when ready for the next block</p>
  </div>`,
  choices: 'ALL_KEYS',
  data: { trial_id: 'main_feedback', block: blockName, exp_id: expID },
});

const getReady = {
  type: jsPsychHtmlKeyboardResponse,
  stimulus: '<div class="red-screen">GET READY!!</div>',
  choices: 'NO_KEYS',
  trial_duration: GET_READY_MS,
  data: { trial_id: 'get_ready', exp_id: expID },
};

const getReadyForReal = keyScreen(
  '<div class="red-screen"><div class="inst">You Are Done With Practice Trials<br><br>' +
    '(press any key to start the main task)</div></div>',
  'get_ready_for_real'
);

// ---------------------------------------------------------------------------
// Startup info (Subject / Session).
// Deploy supplies the counterbalancing group separately from participant identity.
// Browser previews can supply subject and session in the URL or startup form.
// ---------------------------------------------------------------------------
const startupInfo = {
  timeline: [{
    type: jsPsychSurveyText,
    questions: [
      { prompt: 'Please enter the Subject Number (1-32767):', name: 'subject', required: true },
      { prompt: 'Please enter the Session Number (1-32767):', name: 'session', required: true },
    ],
    data: { trial_id: 'startup_info', exp_id: expID },
    on_finish: (data) => setSubject(data.response.subject, data.response.session),
  }],
  conditional_function: () => {
    const groupIndex = window.efVars && window.efVars.group_index;
    if (groupIndex !== undefined && groupIndex !== null) {
      setSubject(null, null, groupIndex);
      return false;
    }
    const urlSubject = jsPsych.data.getURLVariable('subject');
    if (urlSubject !== undefined) {
      setSubject(urlSubject, jsPsych.data.getURLVariable('session') || null);
      return false;
    }
    return true;
  },
};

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

  timeline.push(
    { type: jsPsychPreload, images: SHAPES.map(imagePath), data: { trial_id: 'preload', exp_id: expID } },
    fullscreen,
    startupInfo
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
    makeBlock(goPracticeTrials(), 'go_practice'),
    practiceFeedback('go_practice'),
    keyScreen(inst('You have completed the first section of practice. \n\n(press any key to continue)'), 'transition_to_ss_practice')
  );

  // StopSignalPracticeRunProc
  timeline.push(
    keyScreen(inst('On some trials, a star outline will appear around the shape. If you see the star outline, try to refrain from pressing any key, regardless of which shape was presented.\n\n(press any key to continue)'), 'inst6'),
    keyScreen(inst('It can be difficult to stop because the star may appear around the time you are about to respond. Continue to respond to shapes as quickly and accurately as possible without waiting for the star. If the star appears, do your best to stop your response.\n\n(press any key to continue)'), 'inst7'),
    keyScreen(inst('After each block, you will see your accuracy and average reaction time on go trials. Try to respond quickly and accurately on go trials and stop when the star appears.\n\n(press any key to review your response keys)'), 'inst8'),
    responseMapping,
    keyScreen(inst('In review:\n\nA black fixation cross indicates the beginning of trial.\n\nPress the key that corresponds to the presented shape.\n\nIf a star outline appears around the shape, try to refrain from responding on that trial.\n\n(Press any key to continue)'), 'inst9'),
    keyScreen(inst('The instructions are now complete.\n\n(Press any key to begin the practice)'), 'inst10'),
    makeBlock(stopPracticeTrials(), 'stop_practice'),
    practiceFeedback('stop_practice'),
    getReadyForReal
  );

  // MainTaskProc x 10
  mainBlocks().forEach((specs, b) => {
    const name = `main_${b + 1}`;
    timeline.push(makeBlock(specs, name), mainFeedback(name), getReady);
  });

  // End the hosted session without an experimenter keypress.
  timeline.push(
    {
      type: jsPsychHtmlKeyboardResponse,
      stimulus: inst('Thank you for completing the task. Press Enter to finish.'),
      choices: ['Enter'],
      data: { trial_id: 'end', exp_id: expID },
    },
    exitFullscreen
  );
};
