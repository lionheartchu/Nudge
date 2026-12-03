import { useRef, useEffect, useState } from 'react';
import { Pause, Play } from '@phosphor-icons/react';
// The homepage film: a poster (<source>.webp), then the muted looping film (<source>.mp4) while it is in view.
// The defaults describe the earlier window-seat film, which stays in public/assets/homepage/editorial-v3/.
export function WindowSeat({ source, width = 1600, height = 700, alt = 'Hands on a laptop beside a sunlit window.' }: { source: string; width?: number; height?: number; alt?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const userPaused = useRef(false);
  const [motion, setMotion] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce), (prefers-reduced-data: reduce)');
    const connection = (navigator as Navigator & { connection?: EventTarget & { saveData: boolean } }).connection;
    const update = () => setMotion(!preference.matches && !connection?.saveData);
    update();
    preference.addEventListener('change', update);
    connection?.addEventListener('change', update);
    return () => {
      preference.removeEventListener('change', update);
      connection?.removeEventListener('change', update);
    };
  }, []);

  useEffect(() => {
    const player = video.current;
    if (!player || !motion || failed) return;
    let visible = false;
    const update = () => {
      if (visible && !document.hidden && !userPaused.current) {
        void player.play().catch(() => {}); // The poster and manual play remain available if autoplay is blocked.
      } else player.pause();
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    }, { threshold: .1 });
    observer.observe(player);
    document.addEventListener('visibilitychange', update);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
      player.pause();
    };
  }, [motion, failed]);

  const toggle = () => {
    const player = video.current;
    if (!player) return;
    userPaused.current = !player.paused;
    if (userPaused.current) player.pause();
    else void player.play().catch(() => setFailed(true));
  };

  return <div className="ed-film">
    <img src={source + '.webp'} width={width} height={height} fetchPriority="high" alt={alt} />
    {motion && !failed && <>
      <video ref={video} aria-hidden="true" muted playsInline loop preload="none" poster={source + '.webp'}
        onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => setFailed(true)}
        src={source + '.mp4'} />
      <button className="ed-play" type="button" onClick={toggle} aria-label={playing ? 'Pause opening film' : 'Play opening film'}>
        {playing ? <Pause size={19} weight="fill" aria-hidden /> : <Play size={19} weight="fill" aria-hidden />}
      </button>
    </>}
  </div>;
}
