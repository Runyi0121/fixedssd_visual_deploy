// Bootstrap only for the static Pages previews. Deploy starts the same timelines itself.
(() => {
  const experimentID = document.currentScript.dataset.experiment;
  const display = document.getElementById('jspsych-target');
  const complete = document.getElementById('preview-complete');
  const download = document.getElementById('download-results');

  const preview = initJsPsych({
    display_element: display,
    on_finish: () => {
      display.hidden = true;
      complete.hidden = false;
    },
  });

  download.addEventListener('click', () => {
    preview.data.get().localSave('json', `${experimentID}-preview.json`);
  });
  window.jsPsych = preview;
  window[`${experimentID}_init`]();
  preview.run(window[`${experimentID}_experiment`]);
})();
