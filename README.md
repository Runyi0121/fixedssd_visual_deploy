# FixedSSD Visual Stop Signal

A jsPsych 7 visual stop-signal task adapted from Patrick Bissett's SimpleStoppingFixedSSDs. On stop trials, a star outline appears for 500 ms at a fixed delay after shape onset. The main task uses 11 stop-signal delays from 0 to 500 ms in 50 ms steps.

The circle, square, and diamond are displayed at 200 × 200 CSS pixels, and the triangle at 230 × 200. The star is 480–490 CSS pixels wide so its outline clears the shapes. Use a fullscreen viewport of at least 480 × 441 CSS pixels to see the entire outline.

## Experiment Factory Deploy

Import this repository and select `fixedssd_visual_deploy`. The task folder contains its `config.json`, `experiment.js`, stylesheet, images, and bundled jsPsych libraries. Deploy loads the timeline and submits results when the participant presses **Enter** at the end.

Set **Number of groups** to **6** in the Prolific Study Collection. Deploy's `group_index` selects one of the six response mappings and is recorded in the trial data. A battery preview without an assigned group uses group 0 by default. A test link can supply a numeric `subject` in the URL to exercise a different mapping. The task starts without a subject/session form.

## Browser preview

Serve this repository from its root:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open the [visual preview](http://localhost:8000/fixedssd_visual_deploy/preview/?subject=3&session=1) in Chrome. The query parameters select the example subject and session. A completed preview offers a JSON download.

The standalone page is [preview/index.html](fixedssd_visual_deploy/preview/index.html). It follows the [integrated-memory stop-signal reference](https://github.com/lynde-wolf/stop_signal_with_integrated_memory_task/tree/7129810/stop_signal_with_integrated_memory). Keeping the preview in a subfolder lets the [Deploy importer](https://github.com/lobennett/expfactory-deploy/blob/2ed43c3/expfactory_deploy/experiments/utils/repo.py#L22) discover the task's configuration.
