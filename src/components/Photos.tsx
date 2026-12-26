import { ArrowCounterClockwise, Pause, Play } from '@phosphor-icons/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import pour from '../assets/photos/pour.mp4';
import poured from '../assets/photos/poured.webp';

/** A wide dark photo with a heading. Phones show the photo above the words, wider screens beside them. */
export function PhotoBanner({ src, alt, title, children }: { src: string; alt: string; title: string; children: ReactNode }) {
  return (
    <header className="on-dark relative overflow-hidden bg-moss text-[#fdf8ee] md:flex md:min-h-88 md:items-center">
      <div className="relative h-[clamp(9rem,26svh,14rem)] md:absolute md:inset-y-0 md:right-0 md:h-auto md:w-[72%]">
        <img src={src} alt={alt} fetchPriority="high" className="absolute inset-0 h-full w-full object-cover object-[50%_55%]" />
        <div className="absolute inset-0 bg-linear-to-t from-moss to-transparent to-45% md:bg-linear-to-r md:to-50%" />
      </div>
      <div className="wrap relative w-full pt-2 pb-9 md:py-12">
        <div className="md:max-w-[42%]">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl">{title}</h1>
          <p className="mt-4 text-lg">{children}</p>
        </div>
      </div>
    </header>
  );
}

/** A short silent clip. It plays once when it comes into view and stops on the poured glass. */
export function Pour({ className = '' }: { className?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<'ready' | 'playing' | 'paused' | 'done'>('ready');
  const play = () => {
    const v = video.current;
    if (!v) return;
    if (v.ended) v.currentTime = 0;
    // A phone in low power mode refuses to play by itself. The button still works there.
    v.play().catch(() => {});
  };
  useEffect(() => {
    const v = video.current;
    if (!v || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        seen.disconnect();
        play();
      },
      { threshold: 0.6 },
    );
    seen.observe(v);
    return () => seen.disconnect();
  }, []);
  const [Icon, label] =
    state === 'playing' ? [Pause, 'Pause'] : state === 'done' ? [ArrowCounterClockwise, 'Pour it again'] : [Play, 'Play the pour'];
  return (
    <div className={className}>
      <video
        ref={video}
        src={pour}
        poster={poured}
        width="560"
        height="700"
        muted
        playsInline
        preload="none"
        aria-label="Whisky being poured into a glass"
        className="aspect-4/5 h-auto w-full rounded-lg bg-tile object-cover"
        onPlaying={() => setState('playing')}
        onPause={(e) => !e.currentTarget.ended && setState('paused')}
        onEnded={() => setState('done')}
      />
      <button className="btn mt-3" onClick={() => (state === 'playing' ? video.current?.pause() : play())}>
        <Icon size="1.1em" aria-hidden />
        {label}
      </button>
    </div>
  );
}
