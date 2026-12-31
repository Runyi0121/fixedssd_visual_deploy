# FixedSSD Visual Stop Signal

A jsPsych 7 visual stop-signal task adapted from Patrick Bissett's SimpleStoppingFixedSSDs. On stop trials, a star outline appears for 500 ms at a fixed delay after shape onset. The main task has 24 blocks of 100 trials. Each block has 78 go trials and 22 stop trials, with two stops at each of 11 delays from 0 to 500 ms in 50 ms steps. Trials are shuffled within each block.

The SVG shapes, CSS star, and task text scale together using the smaller viewport ratio relative to a 1280 × 720 CSS-pixel screen. The dimensions and filled areas below are at that reference size. The shapes are centered in the screen except for the triangle, which is 18 px above screen center. The star is centered horizontally and 6 px above screen center. Thus the triangle is 12 px above the star's center. These positions and text sizes scale with the dimensions on other screens. At the reference size, instructions and feedback use 31.2 px text, fixation uses 83.2 px, and GET READY uses 124.8 px.

| Stimulus | Width × height | Position relative to screen center | Filled area |
| --- | ---: | ---: | ---: |
| Square | 136 × 136 px | 0 px horizontal, 0 px vertical | 18,496 px² |
| Circle | 150 × 150 px | 0 px horizontal, 0 px vertical | 5,625π ≈ 17,671.46 px² |
| Triangle | 174.8 × 152 px | 0 px horizontal, 18 px up | 13,284.8 px² |
| Diamond | 170 × 170 px | 0 px horizontal, 0 px vertical | 14,450 px² |
| Stop-signal star | 392 × 360 px | 0 px horizontal, 6 px up | Outline; area varies with the clip path |

The triangle retains the SVG's 115:100 width-to-height ratio. The diamond area is half its 170 × 170 bounding box. Physical size also depends on the display and viewing distance.

Each practice section can repeat once if first-attempt go-trial accuracy is below 60%. The response-key mapping appears before the second attempt. Go-only practice has 12 go trials, so 0–7 correct triggers a retry. Stop practice has 8 go and 4 stop trials, so 0–4 correct go responses triggers a retry. If the second attempt's go-trial accuracy is below 70%, the session ends after a 15-second performance message. Otherwise it continues. A first attempt from 60% to below 70% continues without a retry. Practice rows carry a `practice_attempt` value of 1 or 2.

After stop-signal practice, participants see a checkpoint explaining the repetitive nature of the 24-block, approximately two-hour main task. They can type `I understand that this task is repetitive, may be tiring, and is expected to take approximately two hours.` to proceed or select **I would like to quit this study**. The typed entry must score above 80% character similarity after case and repeated whitespace are normalized. A score of exactly 80% does not pass. The page blocks normal copy, paste, and drag-and-drop interactions. A quit choice and an unsuccessful entry each end the session after a distinct 15-second message. The response, similarity score, quit choice, and pass result are saved in the `duration_acknowledgment` data row. The 23 between-block rest screens allow a keypress to continue early and advance automatically after 60 seconds. After 50 seconds, a new message warns that the next block starts in 10 seconds and allows a keypress to start it immediately. All other screens that ask for any key end the session after 90 seconds without a response, following a 15-second inactivity message. After block 24, the final feedback screen leads directly to a 15-second thank-you page.

Participants see qualitative guidance after each main block; numerical reaction time and accuracy are saved in trial data and are not shown on feedback screens. A block with go-trial accuracy below 75% ends the session after a 15-second performance message. Otherwise, go accuracy below 90% displays the assigned key mapping, and mean go reaction time over 750 ms prompts faster responses. The feedback row records these as `performance_flags`.

## Experiment Factory Deploy

Import this repository and select `fixedssd_visual_deploy`. The task folder contains its `config.json`, `experiment.js`, stylesheet, images, and bundled jsPsych libraries. Deploy loads the timeline and submits results when the task ends automatically.

Set **Number of groups** to **6** in the Prolific Study Collection. Deploy's `group_index` selects one of the six response mappings and is recorded in the trial data. A battery preview without an assigned group uses group 0 by default. A test link can supply a numeric `subject` in the URL to exercise a different mapping. The task starts without a subject/session form.

## Browser preview

Serve this repository from its root:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open the [visual preview](http://localhost:8000/fixedssd_visual_deploy/preview/?subject=3&session=1) in Chrome. The query parameters select the example subject and session. A completed preview offers a JSON download.

The standalone page is [preview/index.html](fixedssd_visual_deploy/preview/index.html). It follows the [integrated-memory stop-signal reference](https://github.com/lynde-wolf/stop_signal_with_integrated_memory_task/tree/7129810/stop_signal_with_integrated_memory). Keeping the preview in a subfolder lets the [Deploy importer](https://github.com/lobennett/expfactory-deploy/blob/2ed43c3/expfactory_deploy/experiments/utils/repo.py#L22) discover the task's configuration.
