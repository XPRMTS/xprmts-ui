# Text reveal

The supplied title moves up through two masks. Press **Replay** to start the motion. Drag the slider to hold the title at any point. The eye opens as the title appears and follows the slider in both directions.

## Use your own text

Put the component on the text element. The text keeps the type settings of the page.

```html
<p class="xpui-text-reveal" data-xpui="text-reveal">We set each line by hand.</p>
```

For several text elements, put the component on their parent. Add `data-xpui-ink` to each text element. Set the background color on the parent.

For custom text, the browser draws a temporary SVG filter over the original letters. Ink fills each line in sequence. Readers can still select the text.

## Playback

- If text starts below the screen, the first pass starts as the text enters the screen. Text already in view stays visible.
- To start a pass, call `XPUI.textReveal.mount(element).play()`. If a pass is active, it continues.
- To show all the text immediately, call `finish()` on the same instance.
- At normal speed, three lines take approximately 900 ms. A pass over custom text takes a maximum of 1.4 seconds.

With reduced motion, forced colors or print output, all text stays visible. The text also stays visible without JavaScript.
