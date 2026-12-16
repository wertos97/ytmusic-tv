(function () {
  'use strict';

  const TRACKS = [
    {
      title: 'Never Gonna Give You Up',
      artist: 'Rick Astley',
      videoId: 'dQw4w9WgXcQ',
      duration: 213,
      accent: '#b6534a'
    },
    {
      title: 'Cheri Cheri Lady',
      artist: 'Modern Talking',
      videoId: 'eNvUS-6PTbs',
      duration: 198,
      accent: '#9a5f8f'
    },
    {
      title: 'Everybody Wants to Rule the World',
      artist: 'Tears for Fears',
      videoId: 'znDgBy2mHbc',
      duration: 252,
      accent: '#5f7f9c'
    }
  ];

  function artwork(track) {
    return 'https://i.ytimg.com/vi/' + track.videoId + '/hq720.jpg';
  }

  function createMockAdapter() {
    let index = 0;
    let time = 42;
    let playing = true;
    let volume = 72;
    let muted = false;
    let status = 'ok';
    let live = false;
    let repeat = 'NONE';
    let timer = null;
    const listeners = new Set();

    function track(indexValue) {
      const item = TRACKS[indexValue % TRACKS.length];
      return {
        title: item.title,
        artist: item.artist,
        videoId: item.videoId,
        artwork: artwork(item),
        isLive: live
      };
    }

    function duration() {
      return TRACKS[index % TRACKS.length].duration;
    }

    function snapshot() {
      if (status === 'error') {
        return {
          status: 'error',
          track: null,
          next: null,
          currentTime: 0,
          duration: 0,
          isPlaying: false,
          isBuffering: false,
          volume,
          muted,
          rate: 1,
          repeat,
          accent: null
        };
      }
      if (status === 'empty') {
        return {
          status: 'empty',
          track: null,
          next: null,
          currentTime: 0,
          duration: 0,
          isPlaying: false,
          isBuffering: false,
          volume,
          muted,
          rate: 1,
          repeat,
          accent: null
        };
      }
      if (status === 'loading') {
        return {
          status: 'loading',
          track: null,
          next: null,
          currentTime: 0,
          duration: 0,
          isPlaying: false,
          isBuffering: false,
          volume,
          muted,
          rate: 1,
          repeat,
          accent: null
        };
      }
      if (status === 'ad') {
        return {
          status: 'ad',
          track: track(index),
          next: null,
          currentTime: time,
          duration: 30,
          isPlaying: playing,
          isBuffering: false,
          volume,
          muted,
          rate: 1,
          repeat,
          accent: TRACKS[index % TRACKS.length].accent
        };
      }

      const current = track(index);
      const nextIndex = (index + 1) % TRACKS.length;
      const next = live ? null : track(nextIndex);

      return {
        status: live ? 'live' : 'ok',
        track: current,
        next,
        currentTime: live ? 0 : time,
        duration: live ? 0 : duration(),
        isPlaying: playing,
        isBuffering: false,
        volume,
        muted,
        rate: 1,
        repeat,
        accent: TRACKS[index % TRACKS.length].accent
      };
    }

    function emit() {
      const snap = snapshot();
      for (const listener of Array.from(listeners)) {
        try {
          listener(snap);
        } catch (err) {
          console.error('[YTV preview]', err);
        }
      }
    }

    function startTimer() {
      if (timer) return;
      timer = setInterval(() => {
        if (playing && status === 'ok' && !live) {
          time += 0.5;
          if (time >= duration()) {
            index = (index + 1) % TRACKS.length;
            time = 0;
          }
          emit();
        }
      }, 500);
    }

    function command(name, value) {
      if (name === 'toggle') {
        playing = !playing;
        emit();
        return { ok: true, isPlaying: playing };
      }
      if (name === 'play') {
        playing = true;
        emit();
        return { ok: true, isPlaying: true };
      }
      if (name === 'pause') {
        playing = false;
        emit();
        return { ok: true, isPlaying: false };
      }
      if (name === 'seek') {
        time = Math.min(Math.max(Number(value) || 0, 0), duration());
        emit();
        return { ok: true, currentTime: time };
      }
      if (name === 'next' || name === 'prev') {
        if (name === 'next') index = (index + 1) % TRACKS.length;
        else index = (index - 1 + TRACKS.length) % TRACKS.length;
        time = 0;
        playing = true;
        emit();
        return { ok: true };
      }
      if (name === 'volume') {
        volume = Math.min(Math.max(volume + (Number(value) || 0), 0), 100);
        if (volume > 0) muted = false;
        emit();
        return { ok: true, volume, muted };
      }
      if (name === 'mute') {
        muted = !muted;
        emit();
        return { ok: true, muted, volume };
      }
      return { ok: false };
    }

    function subscribe(listener) {
      listeners.add(listener);
      listener(snapshot());
      startTimer();
      return () => {
        listeners.delete(listener);
        if (!listeners.size) {
          clearInterval(timer);
          timer = null;
        }
      };
    }

    function retry() {
      status = 'ok';
      live = false;
      playing = true;
      time = 42;
      emit();
    }

    function setState(name) {
      if (name !== 'repeat-one') repeat = 'NONE';
      if (name === 'normal') {
        status = 'ok';
        live = false;
        playing = true;
        time = 42;
      } else if (name === 'pause') {
        status = 'ok';
        live = false;
        playing = false;
        time = Math.round(duration() * 0.35);
      } else if (name === 'next15') {
        status = 'ok';
        live = false;
        playing = true;
        time = Math.max(0, duration() - 12);
      } else if (name === 'ad') {
        status = 'ad';
        live = false;
        playing = true;
        time = 6;
      } else if (name === 'empty') {
        status = 'empty';
        live = false;
        playing = false;
      } else if (name === 'error') {
        status = 'error';
        live = false;
        playing = false;
      } else if (name === 'live') {
        status = 'ok';
        live = true;
        playing = true;
        time = 0;
      } else if (name === 'repeat-one') {
        status = 'ok';
        live = false;
        playing = true;
        repeat = 'ONE';
        time = Math.max(0, duration() - 9);
      } else if (name === 'playing') {
        status = 'ok';
        live = false;
        playing = true;
        time = 42;
      }
      emit();
    }

    return {
      subscribe,
      command,
      retry,
      getSnapshot: snapshot,
      setState
    };
  }

  window.createMockAdapter = createMockAdapter;
})();
