import { createElement } from 'react';

export type FieldRoom = 'teal' | 'plum' | 'mineral-teal' | 'mineral-blue' | 'mineral-teal-refined' | 'forward-fold';
export function UndertowField({ room }: { room: FieldRoom }) {
  return <div className="undertow-field" data-room={room} aria-hidden="true">
    <img src={'/assets/homepage/undertow/' + room + '.webp'} alt="" width="1440" height="900" decoding="async" />
    {createElement('nudge-undertow', { 'data-room': room, key: room })}
    <script async type="module" src="/experiments/optical-field/chapter.js" />
  </div>;
}
