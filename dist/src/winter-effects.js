import { React } from '../assets/scene-runtime.js';
const h = React.createElement;

// Three composited light bands and three occasional shooting stars, no canvas loop.
export function WinterAtmosphere() {
  return h('div', { className: 'winter-atmosphere', 'aria-hidden': true },
    h('div', { className: 'aurora aurora-teal' }),
    h('div', { className: 'aurora aurora-rose' }),
    h('div', { className: 'aurora aurora-blue' }),
    h('div', { className: 'night-vignette' }),
    ...[0, 1, 2].map(index => h('i', { key: index, className: `shooting-star shooting-star-${index}` })));
}

export function WishFlight({ text, flightId }) {
  return h('div', { className: 'wish-flight', key: flightId, 'aria-hidden': true },
    h('div', { className: 'wish-comet' }, '✦'),
    h('p', null, text),
    ...Array.from({ length: 10 }, (_, index) => h('i', { key: index,
      style: { '--spark-x': `${Math.cos(index * Math.PI / 5) * 110}px`,
        '--spark-y': `${Math.sin(index * Math.PI / 5) * 75}px`, '--spark-delay': `${index * .04}s` } })));
}
