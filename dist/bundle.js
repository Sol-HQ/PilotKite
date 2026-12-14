var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/howler/dist/howler.js
var require_howler = __commonJS({
  "node_modules/howler/dist/howler.js"(exports) {
    (function() {
      "use strict";
      var HowlerGlobal2 = function() {
        this.init();
      };
      HowlerGlobal2.prototype = {
        /**
         * Initialize the global Howler object.
         * @return {Howler}
         */
        init: function() {
          var self = this || Howler4;
          self._counter = 1e3;
          self._html5AudioPool = [];
          self.html5PoolSize = 10;
          self._codecs = {};
          self._howls = [];
          self._muted = false;
          self._volume = 1;
          self._canPlayEvent = "canplaythrough";
          self._navigator = typeof window !== "undefined" && window.navigator ? window.navigator : null;
          self.masterGain = null;
          self.noAudio = false;
          self.usingWebAudio = true;
          self.autoSuspend = true;
          self.ctx = null;
          self.autoUnlock = true;
          self._setup();
          return self;
        },
        /**
         * Get/set the global volume for all sounds.
         * @param  {Float} vol Volume from 0.0 to 1.0.
         * @return {Howler/Float}     Returns self or current volume.
         */
        volume: function(vol) {
          var self = this || Howler4;
          vol = parseFloat(vol);
          if (!self.ctx) {
            setupAudioContext();
          }
          if (typeof vol !== "undefined" && vol >= 0 && vol <= 1) {
            self._volume = vol;
            if (self._muted) {
              return self;
            }
            if (self.usingWebAudio) {
              self.masterGain.gain.setValueAtTime(vol, Howler4.ctx.currentTime);
            }
            for (var i = 0; i < self._howls.length; i++) {
              if (!self._howls[i]._webAudio) {
                var ids = self._howls[i]._getSoundIds();
                for (var j = 0; j < ids.length; j++) {
                  var sound = self._howls[i]._soundById(ids[j]);
                  if (sound && sound._node) {
                    sound._node.volume = sound._volume * vol;
                  }
                }
              }
            }
            return self;
          }
          return self._volume;
        },
        /**
         * Handle muting and unmuting globally.
         * @param  {Boolean} muted Is muted or not.
         */
        mute: function(muted) {
          var self = this || Howler4;
          if (!self.ctx) {
            setupAudioContext();
          }
          self._muted = muted;
          if (self.usingWebAudio) {
            self.masterGain.gain.setValueAtTime(muted ? 0 : self._volume, Howler4.ctx.currentTime);
          }
          for (var i = 0; i < self._howls.length; i++) {
            if (!self._howls[i]._webAudio) {
              var ids = self._howls[i]._getSoundIds();
              for (var j = 0; j < ids.length; j++) {
                var sound = self._howls[i]._soundById(ids[j]);
                if (sound && sound._node) {
                  sound._node.muted = muted ? true : sound._muted;
                }
              }
            }
          }
          return self;
        },
        /**
         * Handle stopping all sounds globally.
         */
        stop: function() {
          var self = this || Howler4;
          for (var i = 0; i < self._howls.length; i++) {
            self._howls[i].stop();
          }
          return self;
        },
        /**
         * Unload and destroy all currently loaded Howl objects.
         * @return {Howler}
         */
        unload: function() {
          var self = this || Howler4;
          for (var i = self._howls.length - 1; i >= 0; i--) {
            self._howls[i].unload();
          }
          if (self.usingWebAudio && self.ctx && typeof self.ctx.close !== "undefined") {
            self.ctx.close();
            self.ctx = null;
            setupAudioContext();
          }
          return self;
        },
        /**
         * Check for codec support of specific extension.
         * @param  {String} ext Audio file extention.
         * @return {Boolean}
         */
        codecs: function(ext) {
          return (this || Howler4)._codecs[ext.replace(/^x-/, "")];
        },
        /**
         * Setup various state values for global tracking.
         * @return {Howler}
         */
        _setup: function() {
          var self = this || Howler4;
          self.state = self.ctx ? self.ctx.state || "suspended" : "suspended";
          self._autoSuspend();
          if (!self.usingWebAudio) {
            if (typeof Audio !== "undefined") {
              try {
                var test = new Audio();
                if (typeof test.oncanplaythrough === "undefined") {
                  self._canPlayEvent = "canplay";
                }
              } catch (e) {
                self.noAudio = true;
              }
            } else {
              self.noAudio = true;
            }
          }
          try {
            var test = new Audio();
            if (test.muted) {
              self.noAudio = true;
            }
          } catch (e) {
          }
          if (!self.noAudio) {
            self._setupCodecs();
          }
          return self;
        },
        /**
         * Check for browser support for various codecs and cache the results.
         * @return {Howler}
         */
        _setupCodecs: function() {
          var self = this || Howler4;
          var audioTest = null;
          try {
            audioTest = typeof Audio !== "undefined" ? new Audio() : null;
          } catch (err) {
            return self;
          }
          if (!audioTest || typeof audioTest.canPlayType !== "function") {
            return self;
          }
          var mpegTest = audioTest.canPlayType("audio/mpeg;").replace(/^no$/, "");
          var ua = self._navigator ? self._navigator.userAgent : "";
          var checkOpera = ua.match(/OPR\/(\d+)/g);
          var isOldOpera = checkOpera && parseInt(checkOpera[0].split("/")[1], 10) < 33;
          var checkSafari = ua.indexOf("Safari") !== -1 && ua.indexOf("Chrome") === -1;
          var safariVersion = ua.match(/Version\/(.*?) /);
          var isOldSafari = checkSafari && safariVersion && parseInt(safariVersion[1], 10) < 15;
          self._codecs = {
            mp3: !!(!isOldOpera && (mpegTest || audioTest.canPlayType("audio/mp3;").replace(/^no$/, ""))),
            mpeg: !!mpegTest,
            opus: !!audioTest.canPlayType('audio/ogg; codecs="opus"').replace(/^no$/, ""),
            ogg: !!audioTest.canPlayType('audio/ogg; codecs="vorbis"').replace(/^no$/, ""),
            oga: !!audioTest.canPlayType('audio/ogg; codecs="vorbis"').replace(/^no$/, ""),
            wav: !!(audioTest.canPlayType('audio/wav; codecs="1"') || audioTest.canPlayType("audio/wav")).replace(/^no$/, ""),
            aac: !!audioTest.canPlayType("audio/aac;").replace(/^no$/, ""),
            caf: !!audioTest.canPlayType("audio/x-caf;").replace(/^no$/, ""),
            m4a: !!(audioTest.canPlayType("audio/x-m4a;") || audioTest.canPlayType("audio/m4a;") || audioTest.canPlayType("audio/aac;")).replace(/^no$/, ""),
            m4b: !!(audioTest.canPlayType("audio/x-m4b;") || audioTest.canPlayType("audio/m4b;") || audioTest.canPlayType("audio/aac;")).replace(/^no$/, ""),
            mp4: !!(audioTest.canPlayType("audio/x-mp4;") || audioTest.canPlayType("audio/mp4;") || audioTest.canPlayType("audio/aac;")).replace(/^no$/, ""),
            weba: !!(!isOldSafari && audioTest.canPlayType('audio/webm; codecs="vorbis"').replace(/^no$/, "")),
            webm: !!(!isOldSafari && audioTest.canPlayType('audio/webm; codecs="vorbis"').replace(/^no$/, "")),
            dolby: !!audioTest.canPlayType('audio/mp4; codecs="ec-3"').replace(/^no$/, ""),
            flac: !!(audioTest.canPlayType("audio/x-flac;") || audioTest.canPlayType("audio/flac;")).replace(/^no$/, "")
          };
          return self;
        },
        /**
         * Some browsers/devices will only allow audio to be played after a user interaction.
         * Attempt to automatically unlock audio on the first user interaction.
         * Concept from: http://paulbakaus.com/tutorials/html5/web-audio-on-ios/
         * @return {Howler}
         */
        _unlockAudio: function() {
          var self = this || Howler4;
          if (self._audioUnlocked || !self.ctx) {
            return;
          }
          self._audioUnlocked = false;
          self.autoUnlock = false;
          if (!self._mobileUnloaded && self.ctx.sampleRate !== 44100) {
            self._mobileUnloaded = true;
            self.unload();
          }
          self._scratchBuffer = self.ctx.createBuffer(1, 1, 22050);
          var unlock = function(e) {
            while (self._html5AudioPool.length < self.html5PoolSize) {
              try {
                var audioNode = new Audio();
                audioNode._unlocked = true;
                self._releaseHtml5Audio(audioNode);
              } catch (e2) {
                self.noAudio = true;
                break;
              }
            }
            for (var i = 0; i < self._howls.length; i++) {
              if (!self._howls[i]._webAudio) {
                var ids = self._howls[i]._getSoundIds();
                for (var j = 0; j < ids.length; j++) {
                  var sound = self._howls[i]._soundById(ids[j]);
                  if (sound && sound._node && !sound._node._unlocked) {
                    sound._node._unlocked = true;
                    sound._node.load();
                  }
                }
              }
            }
            self._autoResume();
            var source = self.ctx.createBufferSource();
            source.buffer = self._scratchBuffer;
            source.connect(self.ctx.destination);
            if (typeof source.start === "undefined") {
              source.noteOn(0);
            } else {
              source.start(0);
            }
            if (typeof self.ctx.resume === "function") {
              self.ctx.resume();
            }
            source.onended = function() {
              source.disconnect(0);
              self._audioUnlocked = true;
              document.removeEventListener("touchstart", unlock, true);
              document.removeEventListener("touchend", unlock, true);
              document.removeEventListener("click", unlock, true);
              document.removeEventListener("keydown", unlock, true);
              for (var i2 = 0; i2 < self._howls.length; i2++) {
                self._howls[i2]._emit("unlock");
              }
            };
          };
          document.addEventListener("touchstart", unlock, true);
          document.addEventListener("touchend", unlock, true);
          document.addEventListener("click", unlock, true);
          document.addEventListener("keydown", unlock, true);
          return self;
        },
        /**
         * Get an unlocked HTML5 Audio object from the pool. If none are left,
         * return a new Audio object and throw a warning.
         * @return {Audio} HTML5 Audio object.
         */
        _obtainHtml5Audio: function() {
          var self = this || Howler4;
          if (self._html5AudioPool.length) {
            return self._html5AudioPool.pop();
          }
          var testPlay = new Audio().play();
          if (testPlay && typeof Promise !== "undefined" && (testPlay instanceof Promise || typeof testPlay.then === "function")) {
            testPlay.catch(function() {
              console.warn("HTML5 Audio pool exhausted, returning potentially locked audio object.");
            });
          }
          return new Audio();
        },
        /**
         * Return an activated HTML5 Audio object to the pool.
         * @return {Howler}
         */
        _releaseHtml5Audio: function(audio) {
          var self = this || Howler4;
          if (audio._unlocked) {
            self._html5AudioPool.push(audio);
          }
          return self;
        },
        /**
         * Automatically suspend the Web Audio AudioContext after no sound has played for 30 seconds.
         * This saves processing/energy and fixes various browser-specific bugs with audio getting stuck.
         * @return {Howler}
         */
        _autoSuspend: function() {
          var self = this;
          if (!self.autoSuspend || !self.ctx || typeof self.ctx.suspend === "undefined" || !Howler4.usingWebAudio) {
            return;
          }
          for (var i = 0; i < self._howls.length; i++) {
            if (self._howls[i]._webAudio) {
              for (var j = 0; j < self._howls[i]._sounds.length; j++) {
                if (!self._howls[i]._sounds[j]._paused) {
                  return self;
                }
              }
            }
          }
          if (self._suspendTimer) {
            clearTimeout(self._suspendTimer);
          }
          self._suspendTimer = setTimeout(function() {
            if (!self.autoSuspend) {
              return;
            }
            self._suspendTimer = null;
            self.state = "suspending";
            var handleSuspension = function() {
              self.state = "suspended";
              if (self._resumeAfterSuspend) {
                delete self._resumeAfterSuspend;
                self._autoResume();
              }
            };
            self.ctx.suspend().then(handleSuspension, handleSuspension);
          }, 3e4);
          return self;
        },
        /**
         * Automatically resume the Web Audio AudioContext when a new sound is played.
         * @return {Howler}
         */
        _autoResume: function() {
          var self = this;
          if (!self.ctx || typeof self.ctx.resume === "undefined" || !Howler4.usingWebAudio) {
            return;
          }
          if (self.state === "running" && self.ctx.state !== "interrupted" && self._suspendTimer) {
            clearTimeout(self._suspendTimer);
            self._suspendTimer = null;
          } else if (self.state === "suspended" || self.state === "running" && self.ctx.state === "interrupted") {
            self.ctx.resume().then(function() {
              self.state = "running";
              for (var i = 0; i < self._howls.length; i++) {
                self._howls[i]._emit("resume");
              }
            });
            if (self._suspendTimer) {
              clearTimeout(self._suspendTimer);
              self._suspendTimer = null;
            }
          } else if (self.state === "suspending") {
            self._resumeAfterSuspend = true;
          }
          return self;
        }
      };
      var Howler4 = new HowlerGlobal2();
      var Howl3 = function(o) {
        var self = this;
        if (!o.src || o.src.length === 0) {
          console.error("An array of source files must be passed with any new Howl.");
          return;
        }
        self.init(o);
      };
      Howl3.prototype = {
        /**
         * Initialize a new Howl group object.
         * @param  {Object} o Passed in properties for this group.
         * @return {Howl}
         */
        init: function(o) {
          var self = this;
          if (!Howler4.ctx) {
            setupAudioContext();
          }
          self._autoplay = o.autoplay || false;
          self._format = typeof o.format !== "string" ? o.format : [o.format];
          self._html5 = o.html5 || false;
          self._muted = o.mute || false;
          self._loop = o.loop || false;
          self._pool = o.pool || 5;
          self._preload = typeof o.preload === "boolean" || o.preload === "metadata" ? o.preload : true;
          self._rate = o.rate || 1;
          self._sprite = o.sprite || {};
          self._src = typeof o.src !== "string" ? o.src : [o.src];
          self._volume = o.volume !== void 0 ? o.volume : 1;
          self._xhr = {
            method: o.xhr && o.xhr.method ? o.xhr.method : "GET",
            headers: o.xhr && o.xhr.headers ? o.xhr.headers : null,
            withCredentials: o.xhr && o.xhr.withCredentials ? o.xhr.withCredentials : false
          };
          self._duration = 0;
          self._state = "unloaded";
          self._sounds = [];
          self._endTimers = {};
          self._queue = [];
          self._playLock = false;
          self._onend = o.onend ? [{ fn: o.onend }] : [];
          self._onfade = o.onfade ? [{ fn: o.onfade }] : [];
          self._onload = o.onload ? [{ fn: o.onload }] : [];
          self._onloaderror = o.onloaderror ? [{ fn: o.onloaderror }] : [];
          self._onplayerror = o.onplayerror ? [{ fn: o.onplayerror }] : [];
          self._onpause = o.onpause ? [{ fn: o.onpause }] : [];
          self._onplay = o.onplay ? [{ fn: o.onplay }] : [];
          self._onstop = o.onstop ? [{ fn: o.onstop }] : [];
          self._onmute = o.onmute ? [{ fn: o.onmute }] : [];
          self._onvolume = o.onvolume ? [{ fn: o.onvolume }] : [];
          self._onrate = o.onrate ? [{ fn: o.onrate }] : [];
          self._onseek = o.onseek ? [{ fn: o.onseek }] : [];
          self._onunlock = o.onunlock ? [{ fn: o.onunlock }] : [];
          self._onresume = [];
          self._webAudio = Howler4.usingWebAudio && !self._html5;
          if (typeof Howler4.ctx !== "undefined" && Howler4.ctx && Howler4.autoUnlock) {
            Howler4._unlockAudio();
          }
          Howler4._howls.push(self);
          if (self._autoplay) {
            self._queue.push({
              event: "play",
              action: function() {
                self.play();
              }
            });
          }
          if (self._preload && self._preload !== "none") {
            self.load();
          }
          return self;
        },
        /**
         * Load the audio file.
         * @return {Howler}
         */
        load: function() {
          var self = this;
          var url = null;
          if (Howler4.noAudio) {
            self._emit("loaderror", null, "No audio support.");
            return;
          }
          if (typeof self._src === "string") {
            self._src = [self._src];
          }
          for (var i = 0; i < self._src.length; i++) {
            var ext, str;
            if (self._format && self._format[i]) {
              ext = self._format[i];
            } else {
              str = self._src[i];
              if (typeof str !== "string") {
                self._emit("loaderror", null, "Non-string found in selected audio sources - ignoring.");
                continue;
              }
              ext = /^data:audio\/([^;,]+);/i.exec(str);
              if (!ext) {
                ext = /\.([^.]+)$/.exec(str.split("?", 1)[0]);
              }
              if (ext) {
                ext = ext[1].toLowerCase();
              }
            }
            if (!ext) {
              console.warn('No file extension was found. Consider using the "format" property or specify an extension.');
            }
            if (ext && Howler4.codecs(ext)) {
              url = self._src[i];
              break;
            }
          }
          if (!url) {
            self._emit("loaderror", null, "No codec support for selected audio sources.");
            return;
          }
          self._src = url;
          self._state = "loading";
          if (window.location.protocol === "https:" && url.slice(0, 5) === "http:") {
            self._html5 = true;
            self._webAudio = false;
          }
          new Sound2(self);
          if (self._webAudio) {
            loadBuffer(self);
          }
          return self;
        },
        /**
         * Play a sound or resume previous playback.
         * @param  {String/Number} sprite   Sprite name for sprite playback or sound id to continue previous.
         * @param  {Boolean} internal Internal Use: true prevents event firing.
         * @return {Number}          Sound ID.
         */
        play: function(sprite, internal) {
          var self = this;
          var id = null;
          if (typeof sprite === "number") {
            id = sprite;
            sprite = null;
          } else if (typeof sprite === "string" && self._state === "loaded" && !self._sprite[sprite]) {
            return null;
          } else if (typeof sprite === "undefined") {
            sprite = "__default";
            if (!self._playLock) {
              var num2 = 0;
              for (var i = 0; i < self._sounds.length; i++) {
                if (self._sounds[i]._paused && !self._sounds[i]._ended) {
                  num2++;
                  id = self._sounds[i]._id;
                }
              }
              if (num2 === 1) {
                sprite = null;
              } else {
                id = null;
              }
            }
          }
          var sound = id ? self._soundById(id) : self._inactiveSound();
          if (!sound) {
            return null;
          }
          if (id && !sprite) {
            sprite = sound._sprite || "__default";
          }
          if (self._state !== "loaded") {
            sound._sprite = sprite;
            sound._ended = false;
            var soundId = sound._id;
            self._queue.push({
              event: "play",
              action: function() {
                self.play(soundId);
              }
            });
            return soundId;
          }
          if (id && !sound._paused) {
            if (!internal) {
              self._loadQueue("play");
            }
            return sound._id;
          }
          if (self._webAudio) {
            Howler4._autoResume();
          }
          var seek = Math.max(0, sound._seek > 0 ? sound._seek : self._sprite[sprite][0] / 1e3);
          var duration = Math.max(0, (self._sprite[sprite][0] + self._sprite[sprite][1]) / 1e3 - seek);
          var timeout = duration * 1e3 / Math.abs(sound._rate);
          var start = self._sprite[sprite][0] / 1e3;
          var stop = (self._sprite[sprite][0] + self._sprite[sprite][1]) / 1e3;
          sound._sprite = sprite;
          sound._ended = false;
          var setParams = function() {
            sound._paused = false;
            sound._seek = seek;
            sound._start = start;
            sound._stop = stop;
            sound._loop = !!(sound._loop || self._sprite[sprite][2]);
          };
          if (seek >= stop) {
            self._ended(sound);
            return;
          }
          var node = sound._node;
          if (self._webAudio) {
            var playWebAudio = function() {
              self._playLock = false;
              setParams();
              self._refreshBuffer(sound);
              var vol = sound._muted || self._muted ? 0 : sound._volume;
              node.gain.setValueAtTime(vol, Howler4.ctx.currentTime);
              sound._playStart = Howler4.ctx.currentTime;
              if (typeof node.bufferSource.start === "undefined") {
                sound._loop ? node.bufferSource.noteGrainOn(0, seek, 86400) : node.bufferSource.noteGrainOn(0, seek, duration);
              } else {
                sound._loop ? node.bufferSource.start(0, seek, 86400) : node.bufferSource.start(0, seek, duration);
              }
              if (timeout !== Infinity) {
                self._endTimers[sound._id] = setTimeout(self._ended.bind(self, sound), timeout);
              }
              if (!internal) {
                setTimeout(function() {
                  self._emit("play", sound._id);
                  self._loadQueue();
                }, 0);
              }
            };
            if (Howler4.state === "running" && Howler4.ctx.state !== "interrupted") {
              playWebAudio();
            } else {
              self._playLock = true;
              self.once("resume", playWebAudio);
              self._clearTimer(sound._id);
            }
          } else {
            var playHtml5 = function() {
              node.currentTime = seek;
              node.muted = sound._muted || self._muted || Howler4._muted || node.muted;
              node.volume = sound._volume * Howler4.volume();
              node.playbackRate = sound._rate;
              try {
                var play = node.play();
                if (play && typeof Promise !== "undefined" && (play instanceof Promise || typeof play.then === "function")) {
                  self._playLock = true;
                  setParams();
                  play.then(function() {
                    self._playLock = false;
                    node._unlocked = true;
                    if (!internal) {
                      self._emit("play", sound._id);
                    } else {
                      self._loadQueue();
                    }
                  }).catch(function() {
                    self._playLock = false;
                    self._emit("playerror", sound._id, "Playback was unable to start. This is most commonly an issue on mobile devices and Chrome where playback was not within a user interaction.");
                    sound._ended = true;
                    sound._paused = true;
                  });
                } else if (!internal) {
                  self._playLock = false;
                  setParams();
                  self._emit("play", sound._id);
                }
                node.playbackRate = sound._rate;
                if (node.paused) {
                  self._emit("playerror", sound._id, "Playback was unable to start. This is most commonly an issue on mobile devices and Chrome where playback was not within a user interaction.");
                  return;
                }
                if (sprite !== "__default" || sound._loop) {
                  self._endTimers[sound._id] = setTimeout(self._ended.bind(self, sound), timeout);
                } else {
                  self._endTimers[sound._id] = function() {
                    self._ended(sound);
                    node.removeEventListener("ended", self._endTimers[sound._id], false);
                  };
                  node.addEventListener("ended", self._endTimers[sound._id], false);
                }
              } catch (err) {
                self._emit("playerror", sound._id, err);
              }
            };
            if (node.src === "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA") {
              node.src = self._src;
              node.load();
            }
            var loadedNoReadyState = window && window.ejecta || !node.readyState && Howler4._navigator.isCocoonJS;
            if (node.readyState >= 3 || loadedNoReadyState) {
              playHtml5();
            } else {
              self._playLock = true;
              self._state = "loading";
              var listener = function() {
                self._state = "loaded";
                playHtml5();
                node.removeEventListener(Howler4._canPlayEvent, listener, false);
              };
              node.addEventListener(Howler4._canPlayEvent, listener, false);
              self._clearTimer(sound._id);
            }
          }
          return sound._id;
        },
        /**
         * Pause playback and save current position.
         * @param  {Number} id The sound ID (empty to pause all in group).
         * @return {Howl}
         */
        pause: function(id) {
          var self = this;
          if (self._state !== "loaded" || self._playLock) {
            self._queue.push({
              event: "pause",
              action: function() {
                self.pause(id);
              }
            });
            return self;
          }
          var ids = self._getSoundIds(id);
          for (var i = 0; i < ids.length; i++) {
            self._clearTimer(ids[i]);
            var sound = self._soundById(ids[i]);
            if (sound && !sound._paused) {
              sound._seek = self.seek(ids[i]);
              sound._rateSeek = 0;
              sound._paused = true;
              self._stopFade(ids[i]);
              if (sound._node) {
                if (self._webAudio) {
                  if (!sound._node.bufferSource) {
                    continue;
                  }
                  if (typeof sound._node.bufferSource.stop === "undefined") {
                    sound._node.bufferSource.noteOff(0);
                  } else {
                    sound._node.bufferSource.stop(0);
                  }
                  self._cleanBuffer(sound._node);
                } else if (!isNaN(sound._node.duration) || sound._node.duration === Infinity) {
                  sound._node.pause();
                }
              }
            }
            if (!arguments[1]) {
              self._emit("pause", sound ? sound._id : null);
            }
          }
          return self;
        },
        /**
         * Stop playback and reset to start.
         * @param  {Number} id The sound ID (empty to stop all in group).
         * @param  {Boolean} internal Internal Use: true prevents event firing.
         * @return {Howl}
         */
        stop: function(id, internal) {
          var self = this;
          if (self._state !== "loaded" || self._playLock) {
            self._queue.push({
              event: "stop",
              action: function() {
                self.stop(id);
              }
            });
            return self;
          }
          var ids = self._getSoundIds(id);
          for (var i = 0; i < ids.length; i++) {
            self._clearTimer(ids[i]);
            var sound = self._soundById(ids[i]);
            if (sound) {
              sound._seek = sound._start || 0;
              sound._rateSeek = 0;
              sound._paused = true;
              sound._ended = true;
              self._stopFade(ids[i]);
              if (sound._node) {
                if (self._webAudio) {
                  if (sound._node.bufferSource) {
                    if (typeof sound._node.bufferSource.stop === "undefined") {
                      sound._node.bufferSource.noteOff(0);
                    } else {
                      sound._node.bufferSource.stop(0);
                    }
                    self._cleanBuffer(sound._node);
                  }
                } else if (!isNaN(sound._node.duration) || sound._node.duration === Infinity) {
                  sound._node.currentTime = sound._start || 0;
                  sound._node.pause();
                  if (sound._node.duration === Infinity) {
                    self._clearSound(sound._node);
                  }
                }
              }
              if (!internal) {
                self._emit("stop", sound._id);
              }
            }
          }
          return self;
        },
        /**
         * Mute/unmute a single sound or all sounds in this Howl group.
         * @param  {Boolean} muted Set to true to mute and false to unmute.
         * @param  {Number} id    The sound ID to update (omit to mute/unmute all).
         * @return {Howl}
         */
        mute: function(muted, id) {
          var self = this;
          if (self._state !== "loaded" || self._playLock) {
            self._queue.push({
              event: "mute",
              action: function() {
                self.mute(muted, id);
              }
            });
            return self;
          }
          if (typeof id === "undefined") {
            if (typeof muted === "boolean") {
              self._muted = muted;
            } else {
              return self._muted;
            }
          }
          var ids = self._getSoundIds(id);
          for (var i = 0; i < ids.length; i++) {
            var sound = self._soundById(ids[i]);
            if (sound) {
              sound._muted = muted;
              if (sound._interval) {
                self._stopFade(sound._id);
              }
              if (self._webAudio && sound._node) {
                sound._node.gain.setValueAtTime(muted ? 0 : sound._volume, Howler4.ctx.currentTime);
              } else if (sound._node) {
                sound._node.muted = Howler4._muted ? true : muted;
              }
              self._emit("mute", sound._id);
            }
          }
          return self;
        },
        /**
         * Get/set the volume of this sound or of the Howl group. This method can optionally take 0, 1 or 2 arguments.
         *   volume() -> Returns the group's volume value.
         *   volume(id) -> Returns the sound id's current volume.
         *   volume(vol) -> Sets the volume of all sounds in this Howl group.
         *   volume(vol, id) -> Sets the volume of passed sound id.
         * @return {Howl/Number} Returns self or current volume.
         */
        volume: function() {
          var self = this;
          var args = arguments;
          var vol, id;
          if (args.length === 0) {
            return self._volume;
          } else if (args.length === 1 || args.length === 2 && typeof args[1] === "undefined") {
            var ids = self._getSoundIds();
            var index = ids.indexOf(args[0]);
            if (index >= 0) {
              id = parseInt(args[0], 10);
            } else {
              vol = parseFloat(args[0]);
            }
          } else if (args.length >= 2) {
            vol = parseFloat(args[0]);
            id = parseInt(args[1], 10);
          }
          var sound;
          if (typeof vol !== "undefined" && vol >= 0 && vol <= 1) {
            if (self._state !== "loaded" || self._playLock) {
              self._queue.push({
                event: "volume",
                action: function() {
                  self.volume.apply(self, args);
                }
              });
              return self;
            }
            if (typeof id === "undefined") {
              self._volume = vol;
            }
            id = self._getSoundIds(id);
            for (var i = 0; i < id.length; i++) {
              sound = self._soundById(id[i]);
              if (sound) {
                sound._volume = vol;
                if (!args[2]) {
                  self._stopFade(id[i]);
                }
                if (self._webAudio && sound._node && !sound._muted) {
                  sound._node.gain.setValueAtTime(vol, Howler4.ctx.currentTime);
                } else if (sound._node && !sound._muted) {
                  sound._node.volume = vol * Howler4.volume();
                }
                self._emit("volume", sound._id);
              }
            }
          } else {
            sound = id ? self._soundById(id) : self._sounds[0];
            return sound ? sound._volume : 0;
          }
          return self;
        },
        /**
         * Fade a currently playing sound between two volumes (if no id is passed, all sounds will fade).
         * @param  {Number} from The value to fade from (0.0 to 1.0).
         * @param  {Number} to   The volume to fade to (0.0 to 1.0).
         * @param  {Number} len  Time in milliseconds to fade.
         * @param  {Number} id   The sound id (omit to fade all sounds).
         * @return {Howl}
         */
        fade: function(from, to, len, id) {
          var self = this;
          if (self._state !== "loaded" || self._playLock) {
            self._queue.push({
              event: "fade",
              action: function() {
                self.fade(from, to, len, id);
              }
            });
            return self;
          }
          from = Math.min(Math.max(0, parseFloat(from)), 1);
          to = Math.min(Math.max(0, parseFloat(to)), 1);
          len = parseFloat(len);
          self.volume(from, id);
          var ids = self._getSoundIds(id);
          for (var i = 0; i < ids.length; i++) {
            var sound = self._soundById(ids[i]);
            if (sound) {
              if (!id) {
                self._stopFade(ids[i]);
              }
              if (self._webAudio && !sound._muted) {
                var currentTime = Howler4.ctx.currentTime;
                var end = currentTime + len / 1e3;
                sound._volume = from;
                sound._node.gain.setValueAtTime(from, currentTime);
                sound._node.gain.linearRampToValueAtTime(to, end);
              }
              self._startFadeInterval(sound, from, to, len, ids[i], typeof id === "undefined");
            }
          }
          return self;
        },
        /**
         * Starts the internal interval to fade a sound.
         * @param  {Object} sound Reference to sound to fade.
         * @param  {Number} from The value to fade from (0.0 to 1.0).
         * @param  {Number} to   The volume to fade to (0.0 to 1.0).
         * @param  {Number} len  Time in milliseconds to fade.
         * @param  {Number} id   The sound id to fade.
         * @param  {Boolean} isGroup   If true, set the volume on the group.
         */
        _startFadeInterval: function(sound, from, to, len, id, isGroup) {
          var self = this;
          var vol = from;
          var diff = to - from;
          var steps = Math.abs(diff / 0.01);
          var stepLen = Math.max(4, steps > 0 ? len / steps : len);
          var lastTick = Date.now();
          sound._fadeTo = to;
          sound._interval = setInterval(function() {
            var tick = (Date.now() - lastTick) / len;
            lastTick = Date.now();
            vol += diff * tick;
            vol = Math.round(vol * 100) / 100;
            if (diff < 0) {
              vol = Math.max(to, vol);
            } else {
              vol = Math.min(to, vol);
            }
            if (self._webAudio) {
              sound._volume = vol;
            } else {
              self.volume(vol, sound._id, true);
            }
            if (isGroup) {
              self._volume = vol;
            }
            if (to < from && vol <= to || to > from && vol >= to) {
              clearInterval(sound._interval);
              sound._interval = null;
              sound._fadeTo = null;
              self.volume(to, sound._id);
              self._emit("fade", sound._id);
            }
          }, stepLen);
        },
        /**
         * Internal method that stops the currently playing fade when
         * a new fade starts, volume is changed or the sound is stopped.
         * @param  {Number} id The sound id.
         * @return {Howl}
         */
        _stopFade: function(id) {
          var self = this;
          var sound = self._soundById(id);
          if (sound && sound._interval) {
            if (self._webAudio) {
              sound._node.gain.cancelScheduledValues(Howler4.ctx.currentTime);
            }
            clearInterval(sound._interval);
            sound._interval = null;
            self.volume(sound._fadeTo, id);
            sound._fadeTo = null;
            self._emit("fade", id);
          }
          return self;
        },
        /**
         * Get/set the loop parameter on a sound. This method can optionally take 0, 1 or 2 arguments.
         *   loop() -> Returns the group's loop value.
         *   loop(id) -> Returns the sound id's loop value.
         *   loop(loop) -> Sets the loop value for all sounds in this Howl group.
         *   loop(loop, id) -> Sets the loop value of passed sound id.
         * @return {Howl/Boolean} Returns self or current loop value.
         */
        loop: function() {
          var self = this;
          var args = arguments;
          var loop, id, sound;
          if (args.length === 0) {
            return self._loop;
          } else if (args.length === 1) {
            if (typeof args[0] === "boolean") {
              loop = args[0];
              self._loop = loop;
            } else {
              sound = self._soundById(parseInt(args[0], 10));
              return sound ? sound._loop : false;
            }
          } else if (args.length === 2) {
            loop = args[0];
            id = parseInt(args[1], 10);
          }
          var ids = self._getSoundIds(id);
          for (var i = 0; i < ids.length; i++) {
            sound = self._soundById(ids[i]);
            if (sound) {
              sound._loop = loop;
              if (self._webAudio && sound._node && sound._node.bufferSource) {
                sound._node.bufferSource.loop = loop;
                if (loop) {
                  sound._node.bufferSource.loopStart = sound._start || 0;
                  sound._node.bufferSource.loopEnd = sound._stop;
                  if (self.playing(ids[i])) {
                    self.pause(ids[i], true);
                    self.play(ids[i], true);
                  }
                }
              }
            }
          }
          return self;
        },
        /**
         * Get/set the playback rate of a sound. This method can optionally take 0, 1 or 2 arguments.
         *   rate() -> Returns the first sound node's current playback rate.
         *   rate(id) -> Returns the sound id's current playback rate.
         *   rate(rate) -> Sets the playback rate of all sounds in this Howl group.
         *   rate(rate, id) -> Sets the playback rate of passed sound id.
         * @return {Howl/Number} Returns self or the current playback rate.
         */
        rate: function() {
          var self = this;
          var args = arguments;
          var rate, id;
          if (args.length === 0) {
            id = self._sounds[0]._id;
          } else if (args.length === 1) {
            var ids = self._getSoundIds();
            var index = ids.indexOf(args[0]);
            if (index >= 0) {
              id = parseInt(args[0], 10);
            } else {
              rate = parseFloat(args[0]);
            }
          } else if (args.length === 2) {
            rate = parseFloat(args[0]);
            id = parseInt(args[1], 10);
          }
          var sound;
          if (typeof rate === "number") {
            if (self._state !== "loaded" || self._playLock) {
              self._queue.push({
                event: "rate",
                action: function() {
                  self.rate.apply(self, args);
                }
              });
              return self;
            }
            if (typeof id === "undefined") {
              self._rate = rate;
            }
            id = self._getSoundIds(id);
            for (var i = 0; i < id.length; i++) {
              sound = self._soundById(id[i]);
              if (sound) {
                if (self.playing(id[i])) {
                  sound._rateSeek = self.seek(id[i]);
                  sound._playStart = self._webAudio ? Howler4.ctx.currentTime : sound._playStart;
                }
                sound._rate = rate;
                if (self._webAudio && sound._node && sound._node.bufferSource) {
                  sound._node.bufferSource.playbackRate.setValueAtTime(rate, Howler4.ctx.currentTime);
                } else if (sound._node) {
                  sound._node.playbackRate = rate;
                }
                var seek = self.seek(id[i]);
                var duration = (self._sprite[sound._sprite][0] + self._sprite[sound._sprite][1]) / 1e3 - seek;
                var timeout = duration * 1e3 / Math.abs(sound._rate);
                if (self._endTimers[id[i]] || !sound._paused) {
                  self._clearTimer(id[i]);
                  self._endTimers[id[i]] = setTimeout(self._ended.bind(self, sound), timeout);
                }
                self._emit("rate", sound._id);
              }
            }
          } else {
            sound = self._soundById(id);
            return sound ? sound._rate : self._rate;
          }
          return self;
        },
        /**
         * Get/set the seek position of a sound. This method can optionally take 0, 1 or 2 arguments.
         *   seek() -> Returns the first sound node's current seek position.
         *   seek(id) -> Returns the sound id's current seek position.
         *   seek(seek) -> Sets the seek position of the first sound node.
         *   seek(seek, id) -> Sets the seek position of passed sound id.
         * @return {Howl/Number} Returns self or the current seek position.
         */
        seek: function() {
          var self = this;
          var args = arguments;
          var seek, id;
          if (args.length === 0) {
            if (self._sounds.length) {
              id = self._sounds[0]._id;
            }
          } else if (args.length === 1) {
            var ids = self._getSoundIds();
            var index = ids.indexOf(args[0]);
            if (index >= 0) {
              id = parseInt(args[0], 10);
            } else if (self._sounds.length) {
              id = self._sounds[0]._id;
              seek = parseFloat(args[0]);
            }
          } else if (args.length === 2) {
            seek = parseFloat(args[0]);
            id = parseInt(args[1], 10);
          }
          if (typeof id === "undefined") {
            return 0;
          }
          if (typeof seek === "number" && (self._state !== "loaded" || self._playLock)) {
            self._queue.push({
              event: "seek",
              action: function() {
                self.seek.apply(self, args);
              }
            });
            return self;
          }
          var sound = self._soundById(id);
          if (sound) {
            if (typeof seek === "number" && seek >= 0) {
              var playing = self.playing(id);
              if (playing) {
                self.pause(id, true);
              }
              sound._seek = seek;
              sound._ended = false;
              self._clearTimer(id);
              if (!self._webAudio && sound._node && !isNaN(sound._node.duration)) {
                sound._node.currentTime = seek;
              }
              var seekAndEmit = function() {
                if (playing) {
                  self.play(id, true);
                }
                self._emit("seek", id);
              };
              if (playing && !self._webAudio) {
                var emitSeek = function() {
                  if (!self._playLock) {
                    seekAndEmit();
                  } else {
                    setTimeout(emitSeek, 0);
                  }
                };
                setTimeout(emitSeek, 0);
              } else {
                seekAndEmit();
              }
            } else {
              if (self._webAudio) {
                var realTime = self.playing(id) ? Howler4.ctx.currentTime - sound._playStart : 0;
                var rateSeek = sound._rateSeek ? sound._rateSeek - sound._seek : 0;
                return sound._seek + (rateSeek + realTime * Math.abs(sound._rate));
              } else {
                return sound._node.currentTime;
              }
            }
          }
          return self;
        },
        /**
         * Check if a specific sound is currently playing or not (if id is provided), or check if at least one of the sounds in the group is playing or not.
         * @param  {Number}  id The sound id to check. If none is passed, the whole sound group is checked.
         * @return {Boolean} True if playing and false if not.
         */
        playing: function(id) {
          var self = this;
          if (typeof id === "number") {
            var sound = self._soundById(id);
            return sound ? !sound._paused : false;
          }
          for (var i = 0; i < self._sounds.length; i++) {
            if (!self._sounds[i]._paused) {
              return true;
            }
          }
          return false;
        },
        /**
         * Get the duration of this sound. Passing a sound id will return the sprite duration.
         * @param  {Number} id The sound id to check. If none is passed, return full source duration.
         * @return {Number} Audio duration in seconds.
         */
        duration: function(id) {
          var self = this;
          var duration = self._duration;
          var sound = self._soundById(id);
          if (sound) {
            duration = self._sprite[sound._sprite][1] / 1e3;
          }
          return duration;
        },
        /**
         * Returns the current loaded state of this Howl.
         * @return {String} 'unloaded', 'loading', 'loaded'
         */
        state: function() {
          return this._state;
        },
        /**
         * Unload and destroy the current Howl object.
         * This will immediately stop all sound instances attached to this group.
         */
        unload: function() {
          var self = this;
          var sounds = self._sounds;
          for (var i = 0; i < sounds.length; i++) {
            if (!sounds[i]._paused) {
              self.stop(sounds[i]._id);
            }
            if (!self._webAudio) {
              self._clearSound(sounds[i]._node);
              sounds[i]._node.removeEventListener("error", sounds[i]._errorFn, false);
              sounds[i]._node.removeEventListener(Howler4._canPlayEvent, sounds[i]._loadFn, false);
              sounds[i]._node.removeEventListener("ended", sounds[i]._endFn, false);
              Howler4._releaseHtml5Audio(sounds[i]._node);
            }
            delete sounds[i]._node;
            self._clearTimer(sounds[i]._id);
          }
          var index = Howler4._howls.indexOf(self);
          if (index >= 0) {
            Howler4._howls.splice(index, 1);
          }
          var remCache = true;
          for (i = 0; i < Howler4._howls.length; i++) {
            if (Howler4._howls[i]._src === self._src || self._src.indexOf(Howler4._howls[i]._src) >= 0) {
              remCache = false;
              break;
            }
          }
          if (cache && remCache) {
            delete cache[self._src];
          }
          Howler4.noAudio = false;
          self._state = "unloaded";
          self._sounds = [];
          self = null;
          return null;
        },
        /**
         * Listen to a custom event.
         * @param  {String}   event Event name.
         * @param  {Function} fn    Listener to call.
         * @param  {Number}   id    (optional) Only listen to events for this sound.
         * @param  {Number}   once  (INTERNAL) Marks event to fire only once.
         * @return {Howl}
         */
        on: function(event, fn, id, once) {
          var self = this;
          var events = self["_on" + event];
          if (typeof fn === "function") {
            events.push(once ? { id, fn, once } : { id, fn });
          }
          return self;
        },
        /**
         * Remove a custom event. Call without parameters to remove all events.
         * @param  {String}   event Event name.
         * @param  {Function} fn    Listener to remove. Leave empty to remove all.
         * @param  {Number}   id    (optional) Only remove events for this sound.
         * @return {Howl}
         */
        off: function(event, fn, id) {
          var self = this;
          var events = self["_on" + event];
          var i = 0;
          if (typeof fn === "number") {
            id = fn;
            fn = null;
          }
          if (fn || id) {
            for (i = 0; i < events.length; i++) {
              var isId = id === events[i].id;
              if (fn === events[i].fn && isId || !fn && isId) {
                events.splice(i, 1);
                break;
              }
            }
          } else if (event) {
            self["_on" + event] = [];
          } else {
            var keys = Object.keys(self);
            for (i = 0; i < keys.length; i++) {
              if (keys[i].indexOf("_on") === 0 && Array.isArray(self[keys[i]])) {
                self[keys[i]] = [];
              }
            }
          }
          return self;
        },
        /**
         * Listen to a custom event and remove it once fired.
         * @param  {String}   event Event name.
         * @param  {Function} fn    Listener to call.
         * @param  {Number}   id    (optional) Only listen to events for this sound.
         * @return {Howl}
         */
        once: function(event, fn, id) {
          var self = this;
          self.on(event, fn, id, 1);
          return self;
        },
        /**
         * Emit all events of a specific type and pass the sound id.
         * @param  {String} event Event name.
         * @param  {Number} id    Sound ID.
         * @param  {Number} msg   Message to go with event.
         * @return {Howl}
         */
        _emit: function(event, id, msg) {
          var self = this;
          var events = self["_on" + event];
          for (var i = events.length - 1; i >= 0; i--) {
            if (!events[i].id || events[i].id === id || event === "load") {
              setTimeout(function(fn) {
                fn.call(this, id, msg);
              }.bind(self, events[i].fn), 0);
              if (events[i].once) {
                self.off(event, events[i].fn, events[i].id);
              }
            }
          }
          self._loadQueue(event);
          return self;
        },
        /**
         * Queue of actions initiated before the sound has loaded.
         * These will be called in sequence, with the next only firing
         * after the previous has finished executing (even if async like play).
         * @return {Howl}
         */
        _loadQueue: function(event) {
          var self = this;
          if (self._queue.length > 0) {
            var task = self._queue[0];
            if (task.event === event) {
              self._queue.shift();
              self._loadQueue();
            }
            if (!event) {
              task.action();
            }
          }
          return self;
        },
        /**
         * Fired when playback ends at the end of the duration.
         * @param  {Sound} sound The sound object to work with.
         * @return {Howl}
         */
        _ended: function(sound) {
          var self = this;
          var sprite = sound._sprite;
          if (!self._webAudio && sound._node && !sound._node.paused && !sound._node.ended && sound._node.currentTime < sound._stop) {
            setTimeout(self._ended.bind(self, sound), 100);
            return self;
          }
          var loop = !!(sound._loop || self._sprite[sprite][2]);
          self._emit("end", sound._id);
          if (!self._webAudio && loop) {
            self.stop(sound._id, true).play(sound._id);
          }
          if (self._webAudio && loop) {
            self._emit("play", sound._id);
            sound._seek = sound._start || 0;
            sound._rateSeek = 0;
            sound._playStart = Howler4.ctx.currentTime;
            var timeout = (sound._stop - sound._start) * 1e3 / Math.abs(sound._rate);
            self._endTimers[sound._id] = setTimeout(self._ended.bind(self, sound), timeout);
          }
          if (self._webAudio && !loop) {
            sound._paused = true;
            sound._ended = true;
            sound._seek = sound._start || 0;
            sound._rateSeek = 0;
            self._clearTimer(sound._id);
            self._cleanBuffer(sound._node);
            Howler4._autoSuspend();
          }
          if (!self._webAudio && !loop) {
            self.stop(sound._id, true);
          }
          return self;
        },
        /**
         * Clear the end timer for a sound playback.
         * @param  {Number} id The sound ID.
         * @return {Howl}
         */
        _clearTimer: function(id) {
          var self = this;
          if (self._endTimers[id]) {
            if (typeof self._endTimers[id] !== "function") {
              clearTimeout(self._endTimers[id]);
            } else {
              var sound = self._soundById(id);
              if (sound && sound._node) {
                sound._node.removeEventListener("ended", self._endTimers[id], false);
              }
            }
            delete self._endTimers[id];
          }
          return self;
        },
        /**
         * Return the sound identified by this ID, or return null.
         * @param  {Number} id Sound ID
         * @return {Object}    Sound object or null.
         */
        _soundById: function(id) {
          var self = this;
          for (var i = 0; i < self._sounds.length; i++) {
            if (id === self._sounds[i]._id) {
              return self._sounds[i];
            }
          }
          return null;
        },
        /**
         * Return an inactive sound from the pool or create a new one.
         * @return {Sound} Sound playback object.
         */
        _inactiveSound: function() {
          var self = this;
          self._drain();
          for (var i = 0; i < self._sounds.length; i++) {
            if (self._sounds[i]._ended) {
              return self._sounds[i].reset();
            }
          }
          return new Sound2(self);
        },
        /**
         * Drain excess inactive sounds from the pool.
         */
        _drain: function() {
          var self = this;
          var limit = self._pool;
          var cnt = 0;
          var i = 0;
          if (self._sounds.length < limit) {
            return;
          }
          for (i = 0; i < self._sounds.length; i++) {
            if (self._sounds[i]._ended) {
              cnt++;
            }
          }
          for (i = self._sounds.length - 1; i >= 0; i--) {
            if (cnt <= limit) {
              return;
            }
            if (self._sounds[i]._ended) {
              if (self._webAudio && self._sounds[i]._node) {
                self._sounds[i]._node.disconnect(0);
              }
              self._sounds.splice(i, 1);
              cnt--;
            }
          }
        },
        /**
         * Get all ID's from the sounds pool.
         * @param  {Number} id Only return one ID if one is passed.
         * @return {Array}    Array of IDs.
         */
        _getSoundIds: function(id) {
          var self = this;
          if (typeof id === "undefined") {
            var ids = [];
            for (var i = 0; i < self._sounds.length; i++) {
              ids.push(self._sounds[i]._id);
            }
            return ids;
          } else {
            return [id];
          }
        },
        /**
         * Load the sound back into the buffer source.
         * @param  {Sound} sound The sound object to work with.
         * @return {Howl}
         */
        _refreshBuffer: function(sound) {
          var self = this;
          sound._node.bufferSource = Howler4.ctx.createBufferSource();
          sound._node.bufferSource.buffer = cache[self._src];
          if (sound._panner) {
            sound._node.bufferSource.connect(sound._panner);
          } else {
            sound._node.bufferSource.connect(sound._node);
          }
          sound._node.bufferSource.loop = sound._loop;
          if (sound._loop) {
            sound._node.bufferSource.loopStart = sound._start || 0;
            sound._node.bufferSource.loopEnd = sound._stop || 0;
          }
          sound._node.bufferSource.playbackRate.setValueAtTime(sound._rate, Howler4.ctx.currentTime);
          return self;
        },
        /**
         * Prevent memory leaks by cleaning up the buffer source after playback.
         * @param  {Object} node Sound's audio node containing the buffer source.
         * @return {Howl}
         */
        _cleanBuffer: function(node) {
          var self = this;
          var isIOS = Howler4._navigator && Howler4._navigator.vendor.indexOf("Apple") >= 0;
          if (!node.bufferSource) {
            return self;
          }
          if (Howler4._scratchBuffer && node.bufferSource) {
            node.bufferSource.onended = null;
            node.bufferSource.disconnect(0);
            if (isIOS) {
              try {
                node.bufferSource.buffer = Howler4._scratchBuffer;
              } catch (e) {
              }
            }
          }
          node.bufferSource = null;
          return self;
        },
        /**
         * Set the source to a 0-second silence to stop any downloading (except in IE).
         * @param  {Object} node Audio node to clear.
         */
        _clearSound: function(node) {
          var checkIE = /MSIE |Trident\//.test(Howler4._navigator && Howler4._navigator.userAgent);
          if (!checkIE) {
            node.src = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
          }
        }
      };
      var Sound2 = function(howl) {
        this._parent = howl;
        this.init();
      };
      Sound2.prototype = {
        /**
         * Initialize a new Sound object.
         * @return {Sound}
         */
        init: function() {
          var self = this;
          var parent = self._parent;
          self._muted = parent._muted;
          self._loop = parent._loop;
          self._volume = parent._volume;
          self._rate = parent._rate;
          self._seek = 0;
          self._paused = true;
          self._ended = true;
          self._sprite = "__default";
          self._id = ++Howler4._counter;
          parent._sounds.push(self);
          self.create();
          return self;
        },
        /**
         * Create and setup a new sound object, whether HTML5 Audio or Web Audio.
         * @return {Sound}
         */
        create: function() {
          var self = this;
          var parent = self._parent;
          var volume = Howler4._muted || self._muted || self._parent._muted ? 0 : self._volume;
          if (parent._webAudio) {
            self._node = typeof Howler4.ctx.createGain === "undefined" ? Howler4.ctx.createGainNode() : Howler4.ctx.createGain();
            self._node.gain.setValueAtTime(volume, Howler4.ctx.currentTime);
            self._node.paused = true;
            self._node.connect(Howler4.masterGain);
          } else if (!Howler4.noAudio) {
            self._node = Howler4._obtainHtml5Audio();
            self._errorFn = self._errorListener.bind(self);
            self._node.addEventListener("error", self._errorFn, false);
            self._loadFn = self._loadListener.bind(self);
            self._node.addEventListener(Howler4._canPlayEvent, self._loadFn, false);
            self._endFn = self._endListener.bind(self);
            self._node.addEventListener("ended", self._endFn, false);
            self._node.src = parent._src;
            self._node.preload = parent._preload === true ? "auto" : parent._preload;
            self._node.volume = volume * Howler4.volume();
            self._node.load();
          }
          return self;
        },
        /**
         * Reset the parameters of this sound to the original state (for recycle).
         * @return {Sound}
         */
        reset: function() {
          var self = this;
          var parent = self._parent;
          self._muted = parent._muted;
          self._loop = parent._loop;
          self._volume = parent._volume;
          self._rate = parent._rate;
          self._seek = 0;
          self._rateSeek = 0;
          self._paused = true;
          self._ended = true;
          self._sprite = "__default";
          self._id = ++Howler4._counter;
          return self;
        },
        /**
         * HTML5 Audio error listener callback.
         */
        _errorListener: function() {
          var self = this;
          self._parent._emit("loaderror", self._id, self._node.error ? self._node.error.code : 0);
          self._node.removeEventListener("error", self._errorFn, false);
        },
        /**
         * HTML5 Audio canplaythrough listener callback.
         */
        _loadListener: function() {
          var self = this;
          var parent = self._parent;
          parent._duration = Math.ceil(self._node.duration * 10) / 10;
          if (Object.keys(parent._sprite).length === 0) {
            parent._sprite = { __default: [0, parent._duration * 1e3] };
          }
          if (parent._state !== "loaded") {
            parent._state = "loaded";
            parent._emit("load");
            parent._loadQueue();
          }
          self._node.removeEventListener(Howler4._canPlayEvent, self._loadFn, false);
        },
        /**
         * HTML5 Audio ended listener callback.
         */
        _endListener: function() {
          var self = this;
          var parent = self._parent;
          if (parent._duration === Infinity) {
            parent._duration = Math.ceil(self._node.duration * 10) / 10;
            if (parent._sprite.__default[1] === Infinity) {
              parent._sprite.__default[1] = parent._duration * 1e3;
            }
            parent._ended(self);
          }
          self._node.removeEventListener("ended", self._endFn, false);
        }
      };
      var cache = {};
      var loadBuffer = function(self) {
        var url = self._src;
        if (cache[url]) {
          self._duration = cache[url].duration;
          loadSound(self);
          return;
        }
        if (/^data:[^;]+;base64,/.test(url)) {
          var data = atob(url.split(",")[1]);
          var dataView = new Uint8Array(data.length);
          for (var i = 0; i < data.length; ++i) {
            dataView[i] = data.charCodeAt(i);
          }
          decodeAudioData(dataView.buffer, self);
        } else {
          var xhr = new XMLHttpRequest();
          xhr.open(self._xhr.method, url, true);
          xhr.withCredentials = self._xhr.withCredentials;
          xhr.responseType = "arraybuffer";
          if (self._xhr.headers) {
            Object.keys(self._xhr.headers).forEach(function(key) {
              xhr.setRequestHeader(key, self._xhr.headers[key]);
            });
          }
          xhr.onload = function() {
            var code = (xhr.status + "")[0];
            if (code !== "0" && code !== "2" && code !== "3") {
              self._emit("loaderror", null, "Failed loading audio file with status: " + xhr.status + ".");
              return;
            }
            decodeAudioData(xhr.response, self);
          };
          xhr.onerror = function() {
            if (self._webAudio) {
              self._html5 = true;
              self._webAudio = false;
              self._sounds = [];
              delete cache[url];
              self.load();
            }
          };
          safeXhrSend(xhr);
        }
      };
      var safeXhrSend = function(xhr) {
        try {
          xhr.send();
        } catch (e) {
          xhr.onerror();
        }
      };
      var decodeAudioData = function(arraybuffer, self) {
        var error = function() {
          self._emit("loaderror", null, "Decoding audio data failed.");
        };
        var success = function(buffer) {
          if (buffer && self._sounds.length > 0) {
            cache[self._src] = buffer;
            loadSound(self, buffer);
          } else {
            error();
          }
        };
        if (typeof Promise !== "undefined" && Howler4.ctx.decodeAudioData.length === 1) {
          Howler4.ctx.decodeAudioData(arraybuffer).then(success).catch(error);
        } else {
          Howler4.ctx.decodeAudioData(arraybuffer, success, error);
        }
      };
      var loadSound = function(self, buffer) {
        if (buffer && !self._duration) {
          self._duration = buffer.duration;
        }
        if (Object.keys(self._sprite).length === 0) {
          self._sprite = { __default: [0, self._duration * 1e3] };
        }
        if (self._state !== "loaded") {
          self._state = "loaded";
          self._emit("load");
          self._loadQueue();
        }
      };
      var setupAudioContext = function() {
        if (!Howler4.usingWebAudio) {
          return;
        }
        try {
          if (typeof AudioContext !== "undefined") {
            Howler4.ctx = new AudioContext();
          } else if (typeof webkitAudioContext !== "undefined") {
            Howler4.ctx = new webkitAudioContext();
          } else {
            Howler4.usingWebAudio = false;
          }
        } catch (e) {
          Howler4.usingWebAudio = false;
        }
        if (!Howler4.ctx) {
          Howler4.usingWebAudio = false;
        }
        var iOS = /iP(hone|od|ad)/.test(Howler4._navigator && Howler4._navigator.platform);
        var appVersion = Howler4._navigator && Howler4._navigator.appVersion.match(/OS (\d+)_(\d+)_?(\d+)?/);
        var version = appVersion ? parseInt(appVersion[1], 10) : null;
        if (iOS && version && version < 9) {
          var safari = /safari/.test(Howler4._navigator && Howler4._navigator.userAgent.toLowerCase());
          if (Howler4._navigator && !safari) {
            Howler4.usingWebAudio = false;
          }
        }
        if (Howler4.usingWebAudio) {
          Howler4.masterGain = typeof Howler4.ctx.createGain === "undefined" ? Howler4.ctx.createGainNode() : Howler4.ctx.createGain();
          Howler4.masterGain.gain.setValueAtTime(Howler4._muted ? 0 : Howler4._volume, Howler4.ctx.currentTime);
          Howler4.masterGain.connect(Howler4.ctx.destination);
        }
        Howler4._setup();
      };
      if (typeof define === "function" && define.amd) {
        define([], function() {
          return {
            Howler: Howler4,
            Howl: Howl3
          };
        });
      }
      if (typeof exports !== "undefined") {
        exports.Howler = Howler4;
        exports.Howl = Howl3;
      }
      if (typeof global !== "undefined") {
        global.HowlerGlobal = HowlerGlobal2;
        global.Howler = Howler4;
        global.Howl = Howl3;
        global.Sound = Sound2;
      } else if (typeof window !== "undefined") {
        window.HowlerGlobal = HowlerGlobal2;
        window.Howler = Howler4;
        window.Howl = Howl3;
        window.Sound = Sound2;
      }
    })();
    (function() {
      "use strict";
      HowlerGlobal.prototype._pos = [0, 0, 0];
      HowlerGlobal.prototype._orientation = [0, 0, -1, 0, 1, 0];
      HowlerGlobal.prototype.stereo = function(pan) {
        var self = this;
        if (!self.ctx || !self.ctx.listener) {
          return self;
        }
        for (var i = self._howls.length - 1; i >= 0; i--) {
          self._howls[i].stereo(pan);
        }
        return self;
      };
      HowlerGlobal.prototype.pos = function(x, y, z) {
        var self = this;
        if (!self.ctx || !self.ctx.listener) {
          return self;
        }
        y = typeof y !== "number" ? self._pos[1] : y;
        z = typeof z !== "number" ? self._pos[2] : z;
        if (typeof x === "number") {
          self._pos = [x, y, z];
          if (typeof self.ctx.listener.positionX !== "undefined") {
            self.ctx.listener.positionX.setTargetAtTime(self._pos[0], Howler.ctx.currentTime, 0.1);
            self.ctx.listener.positionY.setTargetAtTime(self._pos[1], Howler.ctx.currentTime, 0.1);
            self.ctx.listener.positionZ.setTargetAtTime(self._pos[2], Howler.ctx.currentTime, 0.1);
          } else {
            self.ctx.listener.setPosition(self._pos[0], self._pos[1], self._pos[2]);
          }
        } else {
          return self._pos;
        }
        return self;
      };
      HowlerGlobal.prototype.orientation = function(x, y, z, xUp, yUp, zUp) {
        var self = this;
        if (!self.ctx || !self.ctx.listener) {
          return self;
        }
        var or = self._orientation;
        y = typeof y !== "number" ? or[1] : y;
        z = typeof z !== "number" ? or[2] : z;
        xUp = typeof xUp !== "number" ? or[3] : xUp;
        yUp = typeof yUp !== "number" ? or[4] : yUp;
        zUp = typeof zUp !== "number" ? or[5] : zUp;
        if (typeof x === "number") {
          self._orientation = [x, y, z, xUp, yUp, zUp];
          if (typeof self.ctx.listener.forwardX !== "undefined") {
            self.ctx.listener.forwardX.setTargetAtTime(x, Howler.ctx.currentTime, 0.1);
            self.ctx.listener.forwardY.setTargetAtTime(y, Howler.ctx.currentTime, 0.1);
            self.ctx.listener.forwardZ.setTargetAtTime(z, Howler.ctx.currentTime, 0.1);
            self.ctx.listener.upX.setTargetAtTime(xUp, Howler.ctx.currentTime, 0.1);
            self.ctx.listener.upY.setTargetAtTime(yUp, Howler.ctx.currentTime, 0.1);
            self.ctx.listener.upZ.setTargetAtTime(zUp, Howler.ctx.currentTime, 0.1);
          } else {
            self.ctx.listener.setOrientation(x, y, z, xUp, yUp, zUp);
          }
        } else {
          return or;
        }
        return self;
      };
      Howl.prototype.init = /* @__PURE__ */ (function(_super) {
        return function(o) {
          var self = this;
          self._orientation = o.orientation || [1, 0, 0];
          self._stereo = o.stereo || null;
          self._pos = o.pos || null;
          self._pannerAttr = {
            coneInnerAngle: typeof o.coneInnerAngle !== "undefined" ? o.coneInnerAngle : 360,
            coneOuterAngle: typeof o.coneOuterAngle !== "undefined" ? o.coneOuterAngle : 360,
            coneOuterGain: typeof o.coneOuterGain !== "undefined" ? o.coneOuterGain : 0,
            distanceModel: typeof o.distanceModel !== "undefined" ? o.distanceModel : "inverse",
            maxDistance: typeof o.maxDistance !== "undefined" ? o.maxDistance : 1e4,
            panningModel: typeof o.panningModel !== "undefined" ? o.panningModel : "HRTF",
            refDistance: typeof o.refDistance !== "undefined" ? o.refDistance : 1,
            rolloffFactor: typeof o.rolloffFactor !== "undefined" ? o.rolloffFactor : 1
          };
          self._onstereo = o.onstereo ? [{ fn: o.onstereo }] : [];
          self._onpos = o.onpos ? [{ fn: o.onpos }] : [];
          self._onorientation = o.onorientation ? [{ fn: o.onorientation }] : [];
          return _super.call(this, o);
        };
      })(Howl.prototype.init);
      Howl.prototype.stereo = function(pan, id) {
        var self = this;
        if (!self._webAudio) {
          return self;
        }
        if (self._state !== "loaded") {
          self._queue.push({
            event: "stereo",
            action: function() {
              self.stereo(pan, id);
            }
          });
          return self;
        }
        var pannerType = typeof Howler.ctx.createStereoPanner === "undefined" ? "spatial" : "stereo";
        if (typeof id === "undefined") {
          if (typeof pan === "number") {
            self._stereo = pan;
            self._pos = [pan, 0, 0];
          } else {
            return self._stereo;
          }
        }
        var ids = self._getSoundIds(id);
        for (var i = 0; i < ids.length; i++) {
          var sound = self._soundById(ids[i]);
          if (sound) {
            if (typeof pan === "number") {
              sound._stereo = pan;
              sound._pos = [pan, 0, 0];
              if (sound._node) {
                sound._pannerAttr.panningModel = "equalpower";
                if (!sound._panner || !sound._panner.pan) {
                  setupPanner(sound, pannerType);
                }
                if (pannerType === "spatial") {
                  if (typeof sound._panner.positionX !== "undefined") {
                    sound._panner.positionX.setValueAtTime(pan, Howler.ctx.currentTime);
                    sound._panner.positionY.setValueAtTime(0, Howler.ctx.currentTime);
                    sound._panner.positionZ.setValueAtTime(0, Howler.ctx.currentTime);
                  } else {
                    sound._panner.setPosition(pan, 0, 0);
                  }
                } else {
                  sound._panner.pan.setValueAtTime(pan, Howler.ctx.currentTime);
                }
              }
              self._emit("stereo", sound._id);
            } else {
              return sound._stereo;
            }
          }
        }
        return self;
      };
      Howl.prototype.pos = function(x, y, z, id) {
        var self = this;
        if (!self._webAudio) {
          return self;
        }
        if (self._state !== "loaded") {
          self._queue.push({
            event: "pos",
            action: function() {
              self.pos(x, y, z, id);
            }
          });
          return self;
        }
        y = typeof y !== "number" ? 0 : y;
        z = typeof z !== "number" ? -0.5 : z;
        if (typeof id === "undefined") {
          if (typeof x === "number") {
            self._pos = [x, y, z];
          } else {
            return self._pos;
          }
        }
        var ids = self._getSoundIds(id);
        for (var i = 0; i < ids.length; i++) {
          var sound = self._soundById(ids[i]);
          if (sound) {
            if (typeof x === "number") {
              sound._pos = [x, y, z];
              if (sound._node) {
                if (!sound._panner || sound._panner.pan) {
                  setupPanner(sound, "spatial");
                }
                if (typeof sound._panner.positionX !== "undefined") {
                  sound._panner.positionX.setValueAtTime(x, Howler.ctx.currentTime);
                  sound._panner.positionY.setValueAtTime(y, Howler.ctx.currentTime);
                  sound._panner.positionZ.setValueAtTime(z, Howler.ctx.currentTime);
                } else {
                  sound._panner.setPosition(x, y, z);
                }
              }
              self._emit("pos", sound._id);
            } else {
              return sound._pos;
            }
          }
        }
        return self;
      };
      Howl.prototype.orientation = function(x, y, z, id) {
        var self = this;
        if (!self._webAudio) {
          return self;
        }
        if (self._state !== "loaded") {
          self._queue.push({
            event: "orientation",
            action: function() {
              self.orientation(x, y, z, id);
            }
          });
          return self;
        }
        y = typeof y !== "number" ? self._orientation[1] : y;
        z = typeof z !== "number" ? self._orientation[2] : z;
        if (typeof id === "undefined") {
          if (typeof x === "number") {
            self._orientation = [x, y, z];
          } else {
            return self._orientation;
          }
        }
        var ids = self._getSoundIds(id);
        for (var i = 0; i < ids.length; i++) {
          var sound = self._soundById(ids[i]);
          if (sound) {
            if (typeof x === "number") {
              sound._orientation = [x, y, z];
              if (sound._node) {
                if (!sound._panner) {
                  if (!sound._pos) {
                    sound._pos = self._pos || [0, 0, -0.5];
                  }
                  setupPanner(sound, "spatial");
                }
                if (typeof sound._panner.orientationX !== "undefined") {
                  sound._panner.orientationX.setValueAtTime(x, Howler.ctx.currentTime);
                  sound._panner.orientationY.setValueAtTime(y, Howler.ctx.currentTime);
                  sound._panner.orientationZ.setValueAtTime(z, Howler.ctx.currentTime);
                } else {
                  sound._panner.setOrientation(x, y, z);
                }
              }
              self._emit("orientation", sound._id);
            } else {
              return sound._orientation;
            }
          }
        }
        return self;
      };
      Howl.prototype.pannerAttr = function() {
        var self = this;
        var args = arguments;
        var o, id, sound;
        if (!self._webAudio) {
          return self;
        }
        if (args.length === 0) {
          return self._pannerAttr;
        } else if (args.length === 1) {
          if (typeof args[0] === "object") {
            o = args[0];
            if (typeof id === "undefined") {
              if (!o.pannerAttr) {
                o.pannerAttr = {
                  coneInnerAngle: o.coneInnerAngle,
                  coneOuterAngle: o.coneOuterAngle,
                  coneOuterGain: o.coneOuterGain,
                  distanceModel: o.distanceModel,
                  maxDistance: o.maxDistance,
                  refDistance: o.refDistance,
                  rolloffFactor: o.rolloffFactor,
                  panningModel: o.panningModel
                };
              }
              self._pannerAttr = {
                coneInnerAngle: typeof o.pannerAttr.coneInnerAngle !== "undefined" ? o.pannerAttr.coneInnerAngle : self._coneInnerAngle,
                coneOuterAngle: typeof o.pannerAttr.coneOuterAngle !== "undefined" ? o.pannerAttr.coneOuterAngle : self._coneOuterAngle,
                coneOuterGain: typeof o.pannerAttr.coneOuterGain !== "undefined" ? o.pannerAttr.coneOuterGain : self._coneOuterGain,
                distanceModel: typeof o.pannerAttr.distanceModel !== "undefined" ? o.pannerAttr.distanceModel : self._distanceModel,
                maxDistance: typeof o.pannerAttr.maxDistance !== "undefined" ? o.pannerAttr.maxDistance : self._maxDistance,
                refDistance: typeof o.pannerAttr.refDistance !== "undefined" ? o.pannerAttr.refDistance : self._refDistance,
                rolloffFactor: typeof o.pannerAttr.rolloffFactor !== "undefined" ? o.pannerAttr.rolloffFactor : self._rolloffFactor,
                panningModel: typeof o.pannerAttr.panningModel !== "undefined" ? o.pannerAttr.panningModel : self._panningModel
              };
            }
          } else {
            sound = self._soundById(parseInt(args[0], 10));
            return sound ? sound._pannerAttr : self._pannerAttr;
          }
        } else if (args.length === 2) {
          o = args[0];
          id = parseInt(args[1], 10);
        }
        var ids = self._getSoundIds(id);
        for (var i = 0; i < ids.length; i++) {
          sound = self._soundById(ids[i]);
          if (sound) {
            var pa = sound._pannerAttr;
            pa = {
              coneInnerAngle: typeof o.coneInnerAngle !== "undefined" ? o.coneInnerAngle : pa.coneInnerAngle,
              coneOuterAngle: typeof o.coneOuterAngle !== "undefined" ? o.coneOuterAngle : pa.coneOuterAngle,
              coneOuterGain: typeof o.coneOuterGain !== "undefined" ? o.coneOuterGain : pa.coneOuterGain,
              distanceModel: typeof o.distanceModel !== "undefined" ? o.distanceModel : pa.distanceModel,
              maxDistance: typeof o.maxDistance !== "undefined" ? o.maxDistance : pa.maxDistance,
              refDistance: typeof o.refDistance !== "undefined" ? o.refDistance : pa.refDistance,
              rolloffFactor: typeof o.rolloffFactor !== "undefined" ? o.rolloffFactor : pa.rolloffFactor,
              panningModel: typeof o.panningModel !== "undefined" ? o.panningModel : pa.panningModel
            };
            var panner = sound._panner;
            if (!panner) {
              if (!sound._pos) {
                sound._pos = self._pos || [0, 0, -0.5];
              }
              setupPanner(sound, "spatial");
              panner = sound._panner;
            }
            panner.coneInnerAngle = pa.coneInnerAngle;
            panner.coneOuterAngle = pa.coneOuterAngle;
            panner.coneOuterGain = pa.coneOuterGain;
            panner.distanceModel = pa.distanceModel;
            panner.maxDistance = pa.maxDistance;
            panner.refDistance = pa.refDistance;
            panner.rolloffFactor = pa.rolloffFactor;
            panner.panningModel = pa.panningModel;
          }
        }
        return self;
      };
      Sound.prototype.init = /* @__PURE__ */ (function(_super) {
        return function() {
          var self = this;
          var parent = self._parent;
          self._orientation = parent._orientation;
          self._stereo = parent._stereo;
          self._pos = parent._pos;
          self._pannerAttr = parent._pannerAttr;
          _super.call(this);
          if (self._stereo) {
            parent.stereo(self._stereo);
          } else if (self._pos) {
            parent.pos(self._pos[0], self._pos[1], self._pos[2], self._id);
          }
        };
      })(Sound.prototype.init);
      Sound.prototype.reset = /* @__PURE__ */ (function(_super) {
        return function() {
          var self = this;
          var parent = self._parent;
          self._orientation = parent._orientation;
          self._stereo = parent._stereo;
          self._pos = parent._pos;
          self._pannerAttr = parent._pannerAttr;
          if (self._stereo) {
            parent.stereo(self._stereo);
          } else if (self._pos) {
            parent.pos(self._pos[0], self._pos[1], self._pos[2], self._id);
          } else if (self._panner) {
            self._panner.disconnect(0);
            self._panner = void 0;
            parent._refreshBuffer(self);
          }
          return _super.call(this);
        };
      })(Sound.prototype.reset);
      var setupPanner = function(sound, type) {
        type = type || "spatial";
        if (type === "spatial") {
          sound._panner = Howler.ctx.createPanner();
          sound._panner.coneInnerAngle = sound._pannerAttr.coneInnerAngle;
          sound._panner.coneOuterAngle = sound._pannerAttr.coneOuterAngle;
          sound._panner.coneOuterGain = sound._pannerAttr.coneOuterGain;
          sound._panner.distanceModel = sound._pannerAttr.distanceModel;
          sound._panner.maxDistance = sound._pannerAttr.maxDistance;
          sound._panner.refDistance = sound._pannerAttr.refDistance;
          sound._panner.rolloffFactor = sound._pannerAttr.rolloffFactor;
          sound._panner.panningModel = sound._pannerAttr.panningModel;
          if (typeof sound._panner.positionX !== "undefined") {
            sound._panner.positionX.setValueAtTime(sound._pos[0], Howler.ctx.currentTime);
            sound._panner.positionY.setValueAtTime(sound._pos[1], Howler.ctx.currentTime);
            sound._panner.positionZ.setValueAtTime(sound._pos[2], Howler.ctx.currentTime);
          } else {
            sound._panner.setPosition(sound._pos[0], sound._pos[1], sound._pos[2]);
          }
          if (typeof sound._panner.orientationX !== "undefined") {
            sound._panner.orientationX.setValueAtTime(sound._orientation[0], Howler.ctx.currentTime);
            sound._panner.orientationY.setValueAtTime(sound._orientation[1], Howler.ctx.currentTime);
            sound._panner.orientationZ.setValueAtTime(sound._orientation[2], Howler.ctx.currentTime);
          } else {
            sound._panner.setOrientation(sound._orientation[0], sound._orientation[1], sound._orientation[2]);
          }
        } else {
          sound._panner = Howler.ctx.createStereoPanner();
          sound._panner.pan.setValueAtTime(sound._stereo, Howler.ctx.currentTime);
        }
        sound._panner.connect(sound._node);
        if (!sound._paused) {
          sound._parent.pause(sound._id, true).play(sound._id, true);
        }
      };
    })();
  }
});

// src/main.ts
import * as THREE4 from "three";

// src/audio.ts
var import_howler = __toESM(require_howler());
function outputNode(ctx) {
  const master = import_howler.Howler.masterGain;
  return master ?? ctx.destination;
}
var AudioEngine = class {
  unlocked = false;
  muted = false;
  windLoop = null;
  oceanLoop = null;
  flutterLoop = null;
  tensionHum = null;
  droneBuzz = null;
  sfxSnap = null;
  sfxSnip = null;
  sfxChirp = null;
  sfxGate = null;
  sfxTear = null;
  sfxClick = null;
  sfxSplash = null;
  windId = null;
  oceanId = null;
  flutterId = null;
  tensionId = null;
  droneId = null;
  oceanVolSmooth = 0;
  initialized = false;
  onUnlocked = null;
  init(muted) {
    this.muted = muted;
    import_howler.Howler.mute(muted);
    if (this.initialized) return;
    this.initialized = true;
    this.windLoop = new import_howler.Howl({ src: ["assets/audio/wind_loop.wav"], loop: true, volume: 0, preload: true });
    this.oceanLoop = new import_howler.Howl({ src: ["assets/audio/ocean_waves_loop.mp3"], loop: true, volume: 0, preload: true });
    this.flutterLoop = new import_howler.Howl({ src: ["assets/audio/flutter_loop.wav"], loop: true, volume: 0, preload: true });
    this.tensionHum = new import_howler.Howl({ src: ["assets/audio/tension_hum.wav"], loop: true, volume: 0, preload: true });
    this.droneBuzz = new import_howler.Howl({ src: ["assets/audio/drone_buzz.wav"], loop: true, volume: 0, preload: true });
    this.sfxSnap = new import_howler.Howl({ src: ["assets/audio/line_snap.wav"], volume: 0.85, preload: true });
    this.sfxSnip = new import_howler.Howl({ src: ["assets/audio/drone_snip.wav"], volume: 0.72, preload: true });
    this.sfxChirp = new import_howler.Howl({ src: ["assets/audio/bird_chirp.wav"], volume: 0.55, preload: true });
    this.sfxGate = new import_howler.Howl({ src: ["assets/audio/gate_chime.wav"], volume: 0.65, preload: true });
    this.sfxTear = new import_howler.Howl({ src: ["assets/audio/panel_tear.wav"], volume: 0.78, preload: true });
    this.sfxClick = new import_howler.Howl({ src: ["assets/audio/ui_click.wav"], volume: 0.48, preload: true });
    this.sfxSplash = new import_howler.Howl({ src: ["assets/audio/water_splash.wav"], volume: 0.82, preload: true });
  }
  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    try {
      if (import_howler.Howler.ctx && import_howler.Howler.ctx.state === "suspended") {
        void import_howler.Howler.ctx.resume();
      }
      if (this.windLoop && this.windId === null) this.windId = this.windLoop.play();
      if (this.oceanLoop && this.oceanId === null) this.oceanId = this.oceanLoop.play();
      if (this.flutterLoop && this.flutterId === null) this.flutterId = this.flutterLoop.play();
      if (this.tensionHum && this.tensionId === null) this.tensionId = this.tensionHum.play();
      if (this.droneBuzz && this.droneId === null) this.droneId = this.droneBuzz.play();
    } catch {
    }
    this.onUnlocked?.();
  }
  setUnlockListener(listener) {
    this.onUnlocked = listener;
  }
  setMuted(muted) {
    this.muted = muted;
    import_howler.Howler.mute(muted);
  }
  isMuted() {
    return this.muted;
  }
  updateContinuous(params) {
    if (!this.unlocked) return;
    if (this.muted) {
      if (this.windLoop && this.windId !== null) this.windLoop.volume(0, this.windId);
      if (this.oceanLoop && this.oceanId !== null) this.oceanLoop.volume(0, this.oceanId);
      if (this.flutterLoop && this.flutterId !== null) this.flutterLoop.volume(0, this.flutterId);
      if (this.tensionHum && this.tensionId !== null) this.tensionHum.volume(0, this.tensionId);
      if (this.droneBuzz && this.droneId !== null) this.droneBuzz.volume(0, this.droneId);
      return;
    }
    const {
      playing,
      windSpeed,
      airspeed,
      tensionRatio,
      stalled,
      tearTotal,
      droneActive,
      wrapCount = 0,
      levelId = "pass",
      musicTrackActive = false
    } = params;
    if (this.windLoop && this.windId !== null) {
      const windNorm = Math.min(1, Math.max(0, (windSpeed - 3.5) / 14));
      const baseVol = levelId === "beach" ? 0.11 : 0.14;
      const targetVol = playing ? baseVol + windNorm * 0.38 : 0.1;
      this.windLoop.volume(targetVol, this.windId);
      this.windLoop.rate(0.85 + windNorm * 0.45, this.windId);
    }
    if (this.oceanLoop && this.oceanId !== null) {
      const targetOcean = musicTrackActive || levelId !== "beach" ? 0 : playing ? 0.08 : 0.04;
      this.oceanVolSmooth += (targetOcean - this.oceanVolSmooth) * 0.12;
      this.oceanLoop.volume(this.oceanVolSmooth, this.oceanId);
    }
    if (this.flutterLoop && this.flutterId !== null) {
      const flutterLevel = playing ? Math.min(1, (stalled ? 0.55 : 0) + Math.max(0, (airspeed - 12) / 14) * 0.45 + tearTotal * 0.35) : 0;
      this.flutterLoop.volume(flutterLevel * 0.35, this.flutterId);
      this.flutterLoop.rate(0.9 + Math.min(0.5, airspeed / 28), this.flutterId);
    }
    if (this.tensionHum && this.tensionId !== null) {
      const wrapHum = Math.min(0.25, Math.abs(wrapCount) * 0.04);
      const humNorm = playing ? Math.max(0, (tensionRatio - 0.38) / 0.62) + wrapHum : 0;
      this.tensionHum.volume(Math.min(0.58, humNorm * 0.5), this.tensionId);
      this.tensionHum.rate(0.8 + humNorm * 0.85, this.tensionId);
    }
    if (this.droneBuzz && this.droneId !== null) {
      this.droneBuzz.volume(droneActive ? 0.42 : 0, this.droneId);
      this.droneBuzz.rate(droneActive ? 1.05 : 1, this.droneId);
    }
  }
  playClick() {
    if (this.unlocked && !this.muted) this.sfxClick?.play();
  }
  playSnap() {
    if (this.unlocked && !this.muted) this.sfxSnap?.play();
  }
  playSnip() {
    if (this.unlocked && !this.muted) this.sfxSnip?.play();
  }
  playChirp() {
    if (this.unlocked && !this.muted) this.sfxChirp?.play();
  }
  playWaterSplash() {
    if (this.unlocked && !this.muted) this.sfxSplash?.play();
  }
  getAudioContext() {
    if (this.muted) return null;
    try {
      const ctx = import_howler.Howler.ctx ?? null;
      if (ctx) {
        if (ctx.state === "suspended") void ctx.resume();
        return ctx;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      const fallback = new AudioCtx();
      if (fallback.state === "suspended") void fallback.resume();
      return fallback;
    } catch {
      return null;
    }
  }
  playSynthBellNote(ctx, freq, startTime, duration, gainPeak) {
    const master = ctx.createGain();
    master.gain.setValueAtTime(1e-4, startTime);
    master.gain.linearRampToValueAtTime(gainPeak, startTime + 8e-3);
    master.gain.exponentialRampToValueAtTime(1e-4, startTime + duration);
    master.connect(outputNode(ctx));
    const osc1 = ctx.createOscillator();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(freq, startTime);
    osc1.connect(master);
    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.28, startTime);
    g2.gain.exponentialRampToValueAtTime(1e-3, startTime + duration * 0.55);
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(freq * 2, startTime);
    osc2.connect(g2);
    g2.connect(master);
    const osc3 = ctx.createOscillator();
    const g3 = ctx.createGain();
    g3.gain.setValueAtTime(0.1, startTime);
    g3.gain.exponentialRampToValueAtTime(1e-3, startTime + duration * 0.35);
    osc3.type = "sine";
    osc3.frequency.setValueAtTime(freq * 3, startTime);
    osc3.connect(g3);
    g3.connect(master);
    osc1.start(startTime);
    osc2.start(startTime);
    osc3.start(startTime);
    osc1.stop(startTime + duration + 0.02);
    osc2.stop(startTime + duration + 0.02);
    osc3.stop(startTime + duration + 0.02);
  }
  playGateChime(sequenceIndex = 0, combo = 1, patternComplete = false) {
    if (!this.unlocked || this.muted) return;
    if (this.sfxGate) {
      const id = this.sfxGate.play();
      const rate = Math.min(1.45, 0.96 + sequenceIndex * 0.075 + Math.min(0.18, (combo - 1) * 0.03));
      this.sfxGate.rate(rate, id);
      this.sfxGate.volume(0.32, id);
    }
    const ctx = this.getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const scaleHz = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
    const idx = Math.max(0, Math.min(scaleHz.length - 1, sequenceIndex));
    const baseFreq = scaleHz[idx];
    this.playSynthBellNote(ctx, baseFreq, now, 0.48, 0.22);
    this.playSynthBellNote(ctx, baseFreq * 1.498, now + 0.055, 0.42, 0.13);
    if (patternComplete) {
      const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      chord.forEach((f, i) => {
        this.playSynthBellNote(ctx, f, now + 0.08 + i * 0.065, 0.62, 0.17);
      });
    }
  }
  playGoldenBirdChime(combo = 1) {
    if (!this.unlocked || this.muted) return;
    if (this.sfxGate) {
      const id = this.sfxGate.play();
      this.sfxGate.rate(Math.min(1.6, 1.18 + (combo - 1) * 0.06), id);
      this.sfxGate.volume(0.35, id);
    }
    const ctx = this.getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [880, 1108.73, 1318.51, 1760];
    notes.forEach((f, i) => {
      this.playSynthBellNote(ctx, f, now + i * 0.045, 0.46, 0.19);
    });
  }
  playTrickChime(combo = 1) {
    if (!this.unlocked || this.muted || !this.sfxGate) return;
    const id = this.sfxGate.play();
    this.sfxGate.rate(Math.min(1.5, 1.04 + (combo - 1) * 0.1), id);
    this.sfxGate.volume(0.5, id);
  }
  playLandingChime() {
    if (!this.unlocked || this.muted || !this.sfxGate) return;
    const id = this.sfxGate.play();
    this.sfxGate.rate(0.82, id);
    this.sfxGate.volume(0.55, id);
  }
  playImpact(severity = 5) {
    if (!this.unlocked || this.muted || !this.sfxTear) return;
    const id = this.sfxTear.play();
    this.sfxTear.rate(0.65, id);
    this.sfxTear.volume(Math.min(0.8, 0.35 + severity * 0.04), id);
  }
  playPanelTear() {
    if (this.unlocked && !this.muted) this.sfxTear?.play();
  }
};

// src/music.ts
var import_howler2 = __toESM(require_howler());
var DEFAULT_MUSIC_SETTINGS = {
  mode: "trance",
  track: "lift",
  volume: 0.62,
  fileName: ""
};
var BPM = 138;
var AMBIENT_URL = "assets/audio/bgm_mountain_breeze.mp3";
function sanitizeMusicSettings(raw) {
  const mode = raw?.mode === "off" || raw?.mode === "ambient" || raw?.mode === "trance" || raw?.mode === "custom" ? raw.mode : DEFAULT_MUSIC_SETTINGS.mode;
  const track = raw?.track === "glide" ? "glide" : "lift";
  const volume = Number.isFinite(raw?.volume) ? Math.min(1, Math.max(0, raw?.volume)) : DEFAULT_MUSIC_SETTINGS.volume;
  const fileName = typeof raw?.fileName === "string" ? raw.fileName.slice(0, 180) : "";
  return { mode, track, volume, fileName };
}
function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}
function tranceChords(track, beat) {
  const pair = beat * 8;
  const sets = track === "lift" ? [
    { tones: [57, 60, 64], bass: 45 },
    { tones: [53, 57, 60], bass: 41 },
    { tones: [60, 64, 67], bass: 48 },
    { tones: [55, 59, 62], bass: 43 }
  ] : [
    { tones: [50, 53, 57], bass: 38 },
    { tones: [46, 50, 53], bass: 34 },
    { tones: [53, 57, 60], bass: 41 },
    { tones: [48, 52, 55], bass: 36 }
  ];
  return sets.map((chord, index) => ({
    start: index * pair,
    end: (index + 1) * pair,
    tones: chord.tones,
    bass: chord.bass
  }));
}
function chordAt(chords, time) {
  return chords.find((chord) => time >= chord.start && time < chord.end) ?? chords[chords.length - 1];
}
function fadeBufferEdges(buffer, seconds) {
  const fade = Math.min(buffer.length / 2, Math.floor(seconds * buffer.sampleRate));
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < fade; i += 1) {
      const gain = i / fade;
      data[i] *= gain;
      data[data.length - 1 - i] *= gain;
    }
  }
}
async function renderTrance(track, sampleRate) {
  const beat = 60 / BPM;
  const duration = beat * 32;
  const length = Math.ceil(duration * sampleRate);
  const ctx = new OfflineAudioContext(2, length, sampleRate);
  const master = ctx.createGain();
  master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 10;
  comp.ratio.value = 2.4;
  comp.attack.value = 0.012;
  comp.release.value = 0.22;
  master.connect(comp);
  comp.connect(ctx.destination);
  const side = ctx.createGain();
  for (let beatIndex = 0; beatIndex < 32; beatIndex += 1) {
    const at = beatIndex * beat;
    side.gain.setValueAtTime(0.2, at);
    side.gain.linearRampToValueAtTime(1, at + beat * 0.58);
  }
  side.connect(master);
  const delay = ctx.createDelay(1.5);
  delay.delayTime.value = beat * 0.75;
  const feedback = ctx.createGain();
  feedback.gain.value = track === "lift" ? 0.32 : 0.22;
  const delaySend = ctx.createGain();
  delaySend.gain.value = track === "lift" ? 0.28 : 0.18;
  delay.connect(feedback);
  feedback.connect(delay);
  delay.connect(delaySend);
  delaySend.connect(master);
  const chords = tranceChords(track, beat);
  const padPeak = track === "lift" ? 1600 : 980;
  for (const chord of chords) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 0.65;
    filter.frequency.setValueAtTime(track === "lift" ? 480 : 320, chord.start);
    filter.frequency.linearRampToValueAtTime(padPeak, chord.end - 0.2);
    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(1e-4, chord.start);
    padGain.gain.linearRampToValueAtTime(0.22, chord.start + 0.7);
    padGain.gain.setValueAtTime(0.22, Math.max(chord.start + 0.7, chord.end - 0.65));
    padGain.gain.linearRampToValueAtTime(1e-4, chord.end);
    filter.connect(padGain);
    padGain.connect(master);
    for (const tone of chord.tones) {
      for (const detune of [-7, 5]) {
        const osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.value = midiToHz(tone);
        osc.detune.value = detune;
        const voice = ctx.createGain();
        voice.gain.value = 0.16;
        osc.connect(voice);
        voice.connect(filter);
        osc.start(chord.start);
        osc.stop(chord.end);
      }
    }
    const noteLen = beat * 0.46;
    for (let at = chord.start + beat * 0.5; at < chord.end - 0.05; at += beat) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = midiToHz(chord.bass);
      const harmonic = ctx.createOscillator();
      harmonic.type = "triangle";
      harmonic.frequency.value = midiToHz(chord.bass) * 2;
      const noteGain = ctx.createGain();
      noteGain.gain.setValueAtTime(1e-4, at);
      noteGain.gain.linearRampToValueAtTime(0.62, at + 0.03);
      noteGain.gain.linearRampToValueAtTime(1e-4, at + noteLen);
      const harmGain = ctx.createGain();
      harmGain.gain.value = 0.18;
      osc.connect(noteGain);
      harmonic.connect(harmGain);
      harmGain.connect(noteGain);
      noteGain.connect(side);
      osc.start(at);
      harmonic.start(at);
      osc.stop(at + noteLen);
      harmonic.stop(at + noteLen);
    }
  }
  const pattern = track === "lift" ? [0, 2, 1, 2, 0, 2, 0, 1] : [0, 1, 2, 1, 2, 0, 1, 2];
  const step = track === "lift" ? beat / 4 : beat / 2;
  const steps = Math.floor(duration / step);
  for (let index = 0; index < steps; index += 1) {
    const at = index * step;
    const chord = chordAt(chords, at);
    const degree = pattern[index % pattern.length];
    const jump = track === "lift" && index % 8 === 6 ? 12 : 0;
    const tone = (degree < chord.tones.length ? chord.tones[degree] : chord.tones[0]) + jump;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = midiToHz(tone + 12);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = track === "lift" ? 2400 : 1400;
    const noteGain = ctx.createGain();
    const pluck = track === "lift" ? 0.11 : 0.18;
    noteGain.gain.setValueAtTime(1e-4, at);
    noteGain.gain.linearRampToValueAtTime(pluck, at + 0.012);
    noteGain.gain.exponentialRampToValueAtTime(1e-4, at + (track === "lift" ? 0.16 : 0.32));
    osc.connect(filter);
    filter.connect(noteGain);
    noteGain.connect(master);
    noteGain.connect(delay);
    osc.start(at);
    osc.stop(at + (track === "lift" ? 0.18 : 0.34));
  }
  for (let beatIndex = 0; beatIndex < 32; beatIndex += 1) {
    const at = beatIndex * beat;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(148, at);
    osc.frequency.exponentialRampToValueAtTime(48, at + 0.09);
    const noteGain = ctx.createGain();
    noteGain.gain.setValueAtTime(0.34, at);
    noteGain.gain.exponentialRampToValueAtTime(1e-4, at + 0.16);
    osc.connect(noteGain);
    noteGain.connect(master);
    osc.start(at);
    osc.stop(at + 0.18);
  }
  const hatLen = Math.floor(sampleRate * 0.04);
  const hatBuffer = ctx.createBuffer(1, hatLen, sampleRate);
  const hatData = hatBuffer.getChannelData(0);
  for (let i = 0; i < hatLen; i += 1) hatData[i] = Math.random() * 2 - 1;
  const hatEvery = track === "lift" ? beat / 2 : beat;
  for (let at = hatEvery; at < duration - 0.05; at += hatEvery) {
    const src = ctx.createBufferSource();
    src.buffer = hatBuffer;
    const highpass = ctx.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.value = 7e3;
    const noteGain = ctx.createGain();
    noteGain.gain.setValueAtTime(0.045, at);
    noteGain.gain.exponentialRampToValueAtTime(1e-4, at + 0.04);
    src.connect(highpass);
    highpass.connect(noteGain);
    noteGain.connect(master);
    src.start(at);
    src.stop(at + 0.045);
  }
  const rendered = await ctx.startRendering();
  fadeBufferEdges(rendered, 0.02);
  return rendered;
}
function howlerContext() {
  const existing = import_howler2.Howler.ctx;
  if (existing) return existing;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) throw new Error("Web Audio is not available");
  return new Ctx();
}
function outputNode2(ctx) {
  const master = import_howler2.Howler.masterGain;
  return master ?? ctx.destination;
}
var MusicEngine = class {
  settings = { ...DEFAULT_MUSIC_SETTINGS };
  unlocked = false;
  muted = false;
  gamePaused = false;
  generation = 0;
  playingKey = "";
  customToken = 0;
  customBuffer = null;
  ambient = null;
  trance = /* @__PURE__ */ new Map();
  gain = null;
  source = null;
  prepare(settings) {
    this.settings = sanitizeMusicSettings(settings);
  }
  getSettings() {
    return { ...this.settings };
  }
  isTrackActive() {
    return !this.muted && this.settings.mode !== "off";
  }
  setMuted(muted) {
    this.muted = muted;
    this.rampGain();
  }
  setGamePaused(paused) {
    if (this.gamePaused === paused) return;
    this.gamePaused = paused;
    this.rampGain();
  }
  setChoice(settings) {
    this.settings = sanitizeMusicSettings(settings);
    if (this.unlocked) void this.apply();
    else this.rampGain();
  }
  unlock() {
    if (this.unlocked) {
      void this.apply();
      return;
    }
    this.unlocked = true;
    try {
      const ctx = howlerContext();
      if (ctx.state === "suspended") void ctx.resume();
    } catch {
      return;
    }
    void this.apply();
  }
  async loadCustomFile(file) {
    const allowed = /\.(mp3|wav|ogg)$/i.test(file.name) || /^audio\/(mpeg|wav|wave|ogg|x-wav)/i.test(file.type);
    if (!allowed) return false;
    try {
      const ctx = howlerContext();
      if (ctx.state === "suspended") await ctx.resume();
      const copy = (await file.arrayBuffer()).slice(0);
      this.customBuffer = await ctx.decodeAudioData(copy);
      this.customToken += 1;
      this.settings = sanitizeMusicSettings({ ...this.settings, mode: "custom", fileName: file.name });
      this.unlocked = true;
      await this.apply();
      return true;
    } catch {
      return false;
    }
  }
  targetGain() {
    if (this.muted || this.gamePaused || this.settings.mode === "off") return 0;
    return this.settings.volume * 0.78;
  }
  ensureGain(ctx) {
    if (!this.gain) {
      this.gain = ctx.createGain();
      this.gain.gain.value = 1e-4;
      this.gain.connect(outputNode2(ctx));
    }
    return this.gain;
  }
  rampGain() {
    if (!this.gain) return;
    const ctx = howlerContext();
    const now = ctx.currentTime;
    const current = this.gain.gain.value;
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setValueAtTime(current, now);
    this.gain.gain.linearRampToValueAtTime(Math.max(1e-4, this.targetGain()), now + 0.08);
  }
  stopSource() {
    const src = this.source;
    this.source = null;
    if (!src) return;
    try {
      src.stop();
    } catch {
    }
    try {
      src.disconnect();
    } catch {
    }
  }
  startBuffer(buffer, key) {
    const ctx = howlerContext();
    const gain = this.ensureGain(ctx);
    this.stopSource();
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.connect(gain);
    const now = ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(1e-4, now);
    gain.gain.linearRampToValueAtTime(Math.max(1e-4, this.targetGain()), now + 0.18);
    src.start();
    this.source = src;
    this.playingKey = key;
  }
  async apply() {
    const generation = ++this.generation;
    const settings = this.settings;
    if (!this.unlocked || settings.mode === "off") {
      this.playingKey = "";
      if (this.gain) this.rampGain();
      window.setTimeout(() => {
        if (generation === this.generation) this.stopSource();
      }, 120);
      return;
    }
    const key = settings.mode === "trance" ? `trance:${settings.track}` : settings.mode === "custom" ? `custom:${this.customToken}` : "ambient";
    if (key === this.playingKey && this.source) {
      this.rampGain();
      return;
    }
    try {
      const ctx = howlerContext();
      if (ctx.state === "suspended") await ctx.resume();
      if (generation !== this.generation) return;
      let buffer = null;
      if (settings.mode === "trance") buffer = await this.tranceBuffer(ctx, settings.track);
      else if (settings.mode === "ambient") buffer = await this.loadAmbient(ctx);
      else buffer = this.customBuffer;
      if (generation !== this.generation) return;
      if (!buffer) {
        this.playingKey = "";
        this.stopSource();
        return;
      }
      this.startBuffer(buffer, key);
    } catch (error) {
      this.playingKey = "";
      console.warn("Music could not start", error);
    }
  }
  async tranceBuffer(ctx, track) {
    const cached = this.trance.get(track);
    if (cached && cached.sampleRate === ctx.sampleRate) return cached;
    const rendered = await renderTrance(track, ctx.sampleRate);
    this.trance.set(track, rendered);
    return rendered;
  }
  async loadAmbient(ctx) {
    if (this.ambient && this.ambient.sampleRate === ctx.sampleRate) return this.ambient;
    const response = await fetch(AMBIENT_URL);
    if (!response.ok) throw new Error("Ambient track missing");
    const copy = (await response.arrayBuffer()).slice(0);
    this.ambient = await ctx.decodeAudioData(copy);
    return this.ambient;
  }
};

// src/physics/kiteSim.ts
import * as THREE2 from "three";

// src/types.ts
var LEVEL_SPECS = {
  summit: {
    id: "summit",
    name: "Summit Practice",
    badge: "Level 1 \u2022 Wide Alpine Ridge",
    windRangeLabel: "Light 6\u20139 mph (or Custom)",
    windMinMph: 6,
    windMaxMph: 9,
    description: "Expansive mountaintop meadow with a clear launch zone and perimeter pines, boulders, and trail markers."
  },
  pass: {
    id: "pass",
    name: "Mountain Pass",
    badge: "Level 2 \u2022 Gusts & Hazards",
    windRangeLabel: "Moderate 9\u201313 mph",
    windMinMph: 9,
    windMaxMph: 13,
    description: "Alpine canyon with moderate wind, gust tunnels, soaring birds, rock pillars, fallen logs, and dense pines."
  },
  beach: {
    id: "beach",
    name: "Exotic Beach",
    badge: "Level 3 \u2022 Coastal Wind",
    windRangeLabel: "Heavier 14\u201319 mph",
    windMinMph: 14,
    windMaxMph: 19,
    description: "Golden tropical shoreline with heavier onshore wind, swaying palms, lifeguard towers, umbrellas, driftwood, and beachgoers."
  }
};
var PROGRESSIVE_STAGES = [
  {
    stageNumber: 1,
    levelId: "summit",
    name: "Stage 1: Summit Practice",
    shortName: "Summit Practice",
    windLabel: "Light 6\u201310 mph",
    windMinMph: 6,
    windMaxMph: 10,
    targetScore: 14e3,
    timeLimitSec: 210,
    recommendedLine: "light",
    recommendedBridleDeg: 28,
    description: "Light summit breeze. Work the center wind window, chain precision rings, Golden Birds & tricks for 14,000 pts in 3:30."
  },
  {
    stageNumber: 2,
    levelId: "pass",
    name: "Stage 2: Mountain Pass",
    shortName: "Mountain Pass",
    windLabel: "Moderate 10\u201315 mph",
    windMinMph: 10,
    windMaxMph: 15,
    targetScore: 24e3,
    timeLimitSec: 240,
    recommendedLine: "medium",
    recommendedBridleDeg: 24,
    description: "Gusty canyon pass & central hazards. Match line weight, carve the power zone & score 24,000 pts in 4:00 cleanly."
  },
  {
    stageNumber: 3,
    levelId: "beach",
    name: "Stage 3: Exotic Beach",
    shortName: "Exotic Beach",
    windLabel: "Heavier 15\u201322 mph",
    windMinMph: 15,
    windMaxMph: 22,
    targetScore: 36e3,
    timeLimitSec: 270,
    recommendedLine: "heavy",
    recommendedBridleDeg: 18,
    description: "Heavy onshore coastal wind & surges. Master center-window precision, Golden Birds & high-combo tricks for 36,000 pts in 4:30."
  }
];
function evaluateLineWindMatch(windMinMph, windMaxMph, lineWeight) {
  const avgWind = (windMinMph + windMaxMph) * 0.5;
  const recommendedLine = avgWind <= 9.5 ? "light" : avgWind <= 14.5 ? "medium" : "heavy";
  if (avgWind <= 9.5) {
    if (lineWeight === "light") {
      return {
        status: "optimal",
        badge: "Optimal Match",
        message: `Light 50 lb glides effortlessly in ${windMinMph}\u2013${windMaxMph} mph air with crisp steering and zero sag.`,
        recommendedLine
      };
    }
    if (lineWeight === "medium") {
      return {
        status: "workable",
        badge: "Slightly Heavy",
        message: `Medium 90 lb flies steadily in ${windMinMph}\u2013${windMaxMph} mph wind, though Light 50 lb is livelier.`,
        recommendedLine
      };
    }
    return {
      status: "heavy_drag",
      badge: "Heavy & Draggy",
      message: `Heavy 150 lb sags and turns sluggishly in light ${windMinMph}\u2013${windMaxMph} mph wind \u2014 try Light 50 lb!`,
      recommendedLine
    };
  }
  if (avgWind <= 14.5) {
    if (lineWeight === "medium") {
      return {
        status: "optimal",
        badge: "Optimal Match",
        message: `Medium 90 lb balances crisp control with gust protection for ${windMinMph}\u2013${windMaxMph} mph wind.`,
        recommendedLine
      };
    }
    if (lineWeight === "light") {
      return {
        status: "snap_risk",
        badge: "Snap Risk in Gusts",
        message: `Light 50 lb is razor-fast but risks snapping in ${windMinMph}\u2013${windMaxMph} mph gusts \u2014 Medium 90 lb is safer.`,
        recommendedLine
      };
    }
    return {
      status: "workable",
      badge: "Safe / Heavier",
      message: `Heavy 150 lb won't snap here, though it feels slightly draggier in lulls than Medium 90 lb.`,
      recommendedLine
    };
  }
  if (lineWeight === "heavy") {
    return {
      status: "optimal",
      badge: "Optimal Match",
      message: `Heavy 150 lb tames ${windMinMph}\u2013${windMaxMph} mph coastal wind with rock-solid pull and reliable control.`,
      recommendedLine
    };
  }
  if (lineWeight === "medium") {
    return {
      status: "workable",
      badge: "High Load",
      message: `Medium 90 lb runs near its limit in ${windMinMph}\u2013${windMaxMph} mph surges \u2014 watch power dives or use Heavy 150 lb.`,
      recommendedLine
    };
  }
  return {
    status: "snap_risk",
    badge: "High Snap Risk",
    message: `Light 50 lb will snap quickly in heavier ${windMinMph}\u2013${windMaxMph} mph wind \u2014 switch to Heavy 150 lb!`,
    recommendedLine
  };
}
var LINE_LENGTH_SPECS = {
  short: {
    id: "short",
    label: "15m Short",
    meters: 15,
    badge: "Agile / Fast",
    description: "Compact window with razor-sharp turns and crisp freestyle slack pops."
  },
  standard: {
    id: "standard",
    label: "25m Standard",
    meters: 25,
    badge: "All-Around / Trick",
    description: "Classic stunt-kite line set balancing trick slack, wind window, and pass soaring."
  },
  long: {
    id: "long",
    label: "35m Long",
    meters: 35,
    badge: "Precision / Power",
    description: "Wide sweeping mountain-pass window for precision passes and deep gust tunnels."
  }
};
var LINE_SPECS = {
  light: {
    id: "light",
    name: "Light 50 lb",
    weightLabel: "50 lb \u2022 68 N Max",
    maxTensionN: 68,
    maxSafeWraps: 5,
    dragCoeff: 7e-3,
    lightWindLiftBonus: 1.3,
    sagFactor: 0.24,
    colorHex: 2508884,
    thickness: 0.014,
    description: "Featherweight Dyneema. Excels in light thermal lulls, but gusts or heavy wraps can snap it."
  },
  medium: {
    id: "medium",
    name: "Medium 90 lb",
    weightLabel: "90 lb \u2022 118 N Max",
    maxTensionN: 118,
    maxSafeWraps: 7,
    dragCoeff: 0.014,
    lightWindLiftBonus: 1,
    sagFactor: 0.46,
    colorHex: 2827293,
    thickness: 0.019,
    description: "Balanced Spectra braid. Crisp freestyle control with dependable strength in moderate gusts."
  },
  heavy: {
    id: "heavy",
    name: "Heavy 150 lb",
    weightLabel: "150 lb \u2022 185 N Max",
    maxTensionN: 185,
    maxSafeWraps: 9,
    dragCoeff: 0.025,
    lightWindLiftBonus: 0.78,
    sagFactor: 0.82,
    colorHex: 6043940,
    thickness: 0.026,
    description: "Gale-rated Dacron. Sags in calm lulls (gain ground!), yet holds firm in roaring gust tunnels."
  }
};
var DEFAULT_CONTROL_SETTINGS = {
  steerSensitivity: 1,
  deadzone: 0.05,
  invertPitch: false,
  bridlePresetDeg: 24,
  controlScheme: "standard",
  practiceWindMph: 12
};

// src/physics/terrain.ts
import * as THREE from "three";
var HANDS_ORIGIN = [0, 15.2, 23.4];
var CAMERA_ORIGIN = [0, 15.65, 24.1];
var activeLevel = "pass";
function setActiveLevel(level) {
  activeLevel = level;
}
function getPilotStart() {
  return [0, getTerrainHeight(0, 23.4), 23.4];
}
var BEACH_WATER_Y = 1.2;
var BEACH_PILOT_MIN_Z = -9.6;
function getTerrainHeight(x, z, levelOverride) {
  const lvl = levelOverride ?? activeLevel;
  if (lvl === "summit") {
    const dx = x;
    const dz = z - 8;
    const dist = Math.hypot(dx, dz);
    let h2 = 16.5;
    h2 += Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.25;
    if (dist > 44) {
      const t = (dist - 44) / 48;
      h2 -= Math.pow(t, 1.45) * 14;
    }
    return h2;
  }
  if (lvl === "beach") {
    const shoreZ = -8.5 + Math.sin(x * 0.045) * 1.6 + Math.cos(x * 0.022) * 0.9;
    const dFromShore = z - shoreZ;
    let h2;
    if (dFromShore >= 0) {
      const beachRise = Math.min(2.6, dFromShore * 0.058 + Math.pow(Math.min(1, dFromShore / 38), 1.35) * 0.75);
      const duneRipple = Math.sin(x * 0.11 + z * 0.07) * 0.11 * THREE.MathUtils.clamp((dFromShore - 6) / 14, 0, 1);
      h2 = BEACH_WATER_Y + beachRise + duneRipple;
      if (z > 32) {
        h2 += Math.min(2.8, (z - 32) * 0.18);
      }
    } else {
      const seaDist = -dFromShore;
      h2 = BEACH_WATER_Y - Math.min(5.2, seaDist * 0.14 + Math.pow(Math.min(1, seaDist / 32), 1.3) * 1.4);
    }
    return h2;
  }
  const ridgeDistZ = Math.max(0, 16.5 - z);
  const valleyDrop = Math.min(1, ridgeDistZ / 20);
  let h = 14 * (1 - valleyDrop) + 0.5 * valleyDrop;
  const plateauFlatness = THREE.MathUtils.clamp((19.5 - z) / 5, 0.2, 1);
  h += Math.sin(x * 0.14) * Math.cos(z * 0.12) * 0.42 * (1 - valleyDrop * 0.5) * plateauFlatness;
  const absX = Math.abs(x);
  const cliffStart = z > 10 ? 20 : 18;
  if (absX > cliffStart) {
    const t = (absX - cliffStart) / 42;
    const cliffRise = Math.pow(t, 1.25) * 18;
    const crags = Math.sin(z * 0.085 + x * 0.05) * 1.6 + Math.cos(z * 0.21 - x * 0.14) * 0.8;
    h += cliffRise + crags * Math.min(1, t * 2);
  }
  if (z < -75) {
    const backT = (-75 - z) / 55;
    h += Math.pow(backT, 1.3) * 22;
  }
  return h;
}
function getTerrainNormal(x, z, out = new THREE.Vector3(), levelOverride) {
  const eps = 0.25;
  const hL = getTerrainHeight(x - eps, z, levelOverride);
  const hR = getTerrainHeight(x + eps, z, levelOverride);
  const hD = getTerrainHeight(x, z - eps, levelOverride);
  const hU = getTerrainHeight(x, z + eps, levelOverride);
  return out.set(hL - hR, 2 * eps, hD - hU).normalize();
}
var GUST_TUNNELS = [
  {
    id: 0,
    name: "Canyon Jet Stream",
    center: [0, 26.5, -1.5],
    radius: 5.2,
    length: 28,
    speedBoost: 5.1,
    turbulence: 1.15,
    colorHex: 2930116
  },
  {
    id: 1,
    name: "West Core Draft",
    center: [-6.5, 22, 1.8],
    radius: 4.5,
    length: 24,
    speedBoost: 4.2,
    turbulence: 0.92,
    colorHex: 4570498
  },
  {
    id: 2,
    name: "East Core Thermal",
    center: [6.5, 23.5, 1.2],
    radius: 4.6,
    length: 24,
    speedBoost: 4.5,
    turbulence: 0.88,
    colorHex: 15706426
  }
];
var BUTTRESS_SPECS = [
  { id: 0, x: -24, z: 14, radius: 12, height: 26, rotY: 0.3 },
  { id: 1, x: -26, z: -4, radius: 14, height: 34, rotY: 1.1 },
  { id: 2, x: -25, z: -24, radius: 14, height: 38, rotY: 2 },
  { id: 3, x: -29, z: -45, radius: 17, height: 42, rotY: 0.7 },
  { id: 4, x: -25, z: -67, radius: 16, height: 40, rotY: 1.8 },
  { id: 5, x: 24, z: 12, radius: 12, height: 26, rotY: -0.4 },
  { id: 6, x: 26, z: -6, radius: 14, height: 35, rotY: -1.2 },
  { id: 7, x: 25, z: -26, radius: 14, height: 37, rotY: -2.1 },
  { id: 8, x: 29, z: -47, radius: 17, height: 44, rotY: -0.8 },
  { id: 9, x: 26, z: -69, radius: 16, height: 39, rotY: -1.7 }
];
var BOULDER_SPECS = [
  { id: 0, x: -8.2, z: 22.8, radiusX: 1.65, radiusY: 1.15, radiusZ: 1.45, rotY: 0.4 },
  { id: 1, x: 8.6, z: 21.4, radiusX: 1.85, radiusY: 1.25, radiusZ: 1.55, rotY: -0.7 },
  { id: 2, x: -11.5, z: 14.2, radiusX: 2.1, radiusY: 1.4, radiusZ: 1.7, rotY: 1.2 },
  { id: 3, x: 11.2, z: 13.5, radiusX: 1.9, radiusY: 1.35, radiusZ: 1.6, rotY: -1.1 },
  { id: 4, x: -6.5, z: 30.5, radiusX: 2.2, radiusY: 1.5, radiusZ: 1.8, rotY: 0.8 },
  { id: 5, x: 7.4, z: 29.8, radiusX: 2, radiusY: 1.35, radiusZ: 1.65, rotY: -0.3 },
  // Additional pass corridor & flank boulders
  { id: 6, x: -13.5, z: 20, radiusX: 2.05, radiusY: 1.45, radiusZ: 1.75, rotY: 0.55 },
  { id: 7, x: 13.8, z: 19.5, radiusX: 1.95, radiusY: 1.38, radiusZ: 1.7, rotY: -0.9 },
  { id: 8, x: -7.4, z: 9.2, radiusX: 1.75, radiusY: 1.25, radiusZ: 1.5, rotY: 1.6 },
  { id: 9, x: 7.8, z: 8.6, radiusX: 1.8, radiusY: 1.3, radiusZ: 1.55, rotY: -1.45 },
  { id: 10, x: -14.2, z: -0.8, radiusX: 2.4, radiusY: 1.75, radiusZ: 2, rotY: 0.25 },
  { id: 11, x: 14.6, z: -1.4, radiusX: 2.35, radiusY: 1.7, radiusZ: 1.95, rotY: -0.6 },
  { id: 12, x: -6.2, z: -13.8, radiusX: 2.15, radiusY: 1.65, radiusZ: 1.85, rotY: 2.1 },
  { id: 13, x: 6.6, z: -14.5, radiusX: 2.25, radiusY: 1.7, radiusZ: 1.9, rotY: -1.9 }
];
var SUMMIT_BOULDER_SPECS = [
  { id: 0, x: -13.2, z: 19.5, radiusX: 1.85, radiusY: 1.35, radiusZ: 1.55, rotY: 0.5 },
  { id: 1, x: 13.6, z: 19, radiusX: 1.9, radiusY: 1.4, radiusZ: 1.65, rotY: -0.8 },
  { id: 2, x: -16.8, z: -1.5, radiusX: 2.8, radiusY: 3.2, radiusZ: 2.2, rotY: 0.35 },
  { id: 3, x: 17.2, z: -1, radiusX: 2.9, radiusY: 3.4, radiusZ: 2.3, rotY: -0.55 },
  { id: 4, x: -24.5, z: 2, radiusX: 2.6, radiusY: 2.4, radiusZ: 2.1, rotY: 1.1 },
  { id: 5, x: 24.8, z: 1.5, radiusX: 2.5, radiusY: 2.3, radiusZ: 2, rotY: -1.2 },
  { id: 6, x: -8.5, z: -16.5, radiusX: 2.7, radiusY: 2.85, radiusZ: 2.15, rotY: 0.75 },
  { id: 7, x: 9, z: -16, radiusX: 2.6, radiusY: 2.7, radiusZ: 2.1, rotY: -0.95 },
  { id: 8, x: -20.5, z: 22.5, radiusX: 2.1, radiusY: 1.6, radiusZ: 1.8, rotY: 1.4 },
  { id: 9, x: 21, z: 22, radiusX: 2.2, radiusY: 1.65, radiusZ: 1.85, rotY: -1.5 }
];
var BEACH_ROCK_SPECS = [
  { id: 0, x: -14.8, z: -5.2, radiusX: 2.2, radiusY: 1.55, radiusZ: 1.85, rotY: 0.4 },
  { id: 1, x: 15.4, z: -4.8, radiusX: 2.35, radiusY: 1.65, radiusZ: 1.9, rotY: -0.6 },
  { id: 2, x: -23.5, z: -3.5, radiusX: 2.8, radiusY: 2.2, radiusZ: 2.3, rotY: 1.1 },
  { id: 3, x: 24.2, z: -3.2, radiusX: 2.7, radiusY: 2.15, radiusZ: 2.25, rotY: -1 },
  { id: 4, x: -19, z: 17.8, radiusX: 1.95, radiusY: 1.25, radiusZ: 1.6, rotY: 0.85 },
  { id: 5, x: 19.6, z: 17.2, radiusX: 2.05, radiusY: 1.3, radiusZ: 1.65, rotY: -0.95 },
  { id: 6, x: -29, z: 6.5, radiusX: 2.6, radiusY: 2.05, radiusZ: 2.1, rotY: 0.3 },
  { id: 7, x: 29.5, z: 6, radiusX: 2.55, radiusY: 2, radiusZ: 2.15, rotY: -0.4 }
];
var ROCK_PILLAR_SPECS = [
  { id: 0, x: -13.6, z: 7.8, baseRadius: 1.95, topRadius: 0.72, height: 7.4, rotY: 0.4 },
  { id: 1, x: 14, z: 7.2, baseRadius: 2.05, topRadius: 0.78, height: 7.8, rotY: -0.65 },
  { id: 2, x: -11.8, z: -7.2, baseRadius: 2.2, topRadius: 0.85, height: 9.2, rotY: 1.15 },
  { id: 3, x: 12.4, z: -8, baseRadius: 2.15, topRadius: 0.82, height: 8.8, rotY: -1.2 },
  { id: 4, x: -16.8, z: -18.5, baseRadius: 2.6, topRadius: 1, height: 11.4, rotY: 0.75 },
  { id: 5, x: 17.2, z: -19.2, baseRadius: 2.55, topRadius: 0.95, height: 11, rotY: -0.85 },
  { id: 6, x: -8.8, z: -26.5, baseRadius: 2.1, topRadius: 0.78, height: 9.6, rotY: 2 },
  { id: 7, x: 9.4, z: -27.2, baseRadius: 2.15, topRadius: 0.8, height: 9.9, rotY: -1.8 },
  // Center-corridor downwind alpine spires (clear of launch pad, framing the power zone)
  { id: 8, x: -5.4, z: -1.8, baseRadius: 1.55, topRadius: 0.58, height: 8.2, rotY: 0.9 },
  { id: 9, x: 5.8, z: -4.2, baseRadius: 1.6, topRadius: 0.62, height: 8.6, rotY: -1.1 }
];
var PASS_LOG_SPECS = [
  { id: 0, x: -9.6, z: 17.5, length: 5.2, radius: 0.44, rotY: 0.42 },
  { id: 1, x: 10, z: 16.8, length: 5, radius: 0.42, rotY: -0.52 },
  { id: 2, x: -11.2, z: 2.2, length: 6, radius: 0.52, rotY: 1.05 },
  { id: 3, x: 11.6, z: 1.6, length: 5.8, radius: 0.5, rotY: -0.95 },
  { id: 4, x: -7.8, z: -16.5, length: 6.4, radius: 0.54, rotY: 0.35 },
  { id: 5, x: 8.2, z: -17.2, length: 6.2, radius: 0.52, rotY: -0.4 }
];
var BEACH_DRIFTWOOD_SPECS = [
  { id: 0, x: -10.8, z: -3.2, length: 4.8, radius: 0.38, rotY: 0.28, isDriftwood: true },
  { id: 1, x: 11.4, z: -3.6, length: 5.1, radius: 0.4, rotY: -0.35, isDriftwood: true },
  { id: 2, x: -18.5, z: 3.5, length: 5.4, radius: 0.42, rotY: 0.75, isDriftwood: true },
  { id: 3, x: 18.8, z: 3, length: 5.2, radius: 0.4, rotY: -0.68, isDriftwood: true },
  { id: 4, x: -5.4, z: -4.8, length: 4.2, radius: 0.34, rotY: 0.15, isDriftwood: true }
];
var SIGNPOST_SPECS = [
  { id: 0, x: -11.8, z: 11.5, height: 3.25, rotY: 0.45 },
  { id: 1, x: 12.2, z: 11, height: 3.25, rotY: -0.55 },
  { id: 2, x: -14.8, z: 2.2, height: 3.4, rotY: 0.85 },
  { id: 3, x: 15.2, z: 1.8, height: 3.4, rotY: -0.9 },
  { id: 4, x: -9.8, z: -8.2, height: 3.3, rotY: 0.25 },
  { id: 5, x: 10.2, z: -7.8, height: 3.3, rotY: -0.3 }
];
var LIFEGUARD_TOWER_SPECS = [
  { id: 0, x: -15.6, z: 10.8, rotY: 0.28, scale: 1 },
  { id: 1, x: 16.2, z: 5.2, rotY: -0.34, scale: 1.04 }
];
function getCliffCragScale(localX, localZ) {
  return 1 + 0.16 * Math.sin(localX * 0.4 + localZ * 0.35);
}
var _tmpNormal = new THREE.Vector3();
function sampleSingleCliff(b, point, radius) {
  const by = getTerrainHeight(b.x, b.z, "pass") - 3;
  const dx = point.x - b.x;
  const dy = point.y - by;
  const dz = point.z - b.z;
  const maxExtent = b.radius * 1.25 + radius + 3;
  if (Math.abs(dx) > maxExtent || Math.abs(dz) > maxExtent) {
    return { hit: false, penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0), buttressId: -1 };
  }
  const cosR = Math.cos(b.rotY);
  const sinR = Math.sin(b.rotY);
  const lx = dx * cosR - dz * sinR;
  const lz = dx * sinR + dz * cosR;
  const ly = dy;
  const ry = b.height * 0.72;
  const nx = lx / b.radius;
  const ny = ly / ry;
  const nz = lz / b.radius;
  const normDist = Math.sqrt(nx * nx + ny * ny + nz * nz);
  if (normDist < 1e-4) {
    return {
      hit: true,
      penetration: b.radius,
      clearance: 0,
      normal: new THREE.Vector3(b.x < 0 ? 1 : -1, 0.3, 0).normalize(),
      buttressId: b.id
    };
  }
  const sx = nx / normDist * b.radius;
  const sz = nz / normDist * b.radius;
  const surfScale = getCliffCragScale(sx, sz) * 0.94;
  const surfRadiusWorld = Math.sqrt(
    (sx * surfScale) ** 2 + (ny / normDist * ry) ** 2 + (sz * surfScale) ** 2
  );
  const pointDistWorld = Math.sqrt(lx * lx + ly * ly + lz * lz);
  const signedDist = pointDistWorld - surfRadiusWorld;
  const clearance = signedDist - radius;
  if (clearance < 0) {
    const gLx = lx / (b.radius * b.radius);
    const gLy = ly / (ry * ry);
    const gLz = lz / (b.radius * b.radius);
    const normal = new THREE.Vector3(gLx * cosR + gLz * sinR, gLy, -gLx * sinR + gLz * cosR).normalize();
    return {
      hit: true,
      penetration: -clearance,
      clearance,
      normal,
      buttressId: b.id
    };
  }
  return { hit: false, penetration: 0, clearance, normal: new THREE.Vector3(0, 1, 0), buttressId: -1 };
}
function sampleCliffCollision(point, radius) {
  if (activeLevel !== "pass") {
    return { hit: false, penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0), buttressId: -1 };
  }
  let bestHit = false;
  let maxPen = 0;
  let minClearance = Infinity;
  let bestId = -1;
  const bestNormal = new THREE.Vector3(0, 1, 0);
  for (const b of BUTTRESS_SPECS) {
    const res = sampleSingleCliff(b, point, radius);
    if (res.clearance < minClearance) minClearance = res.clearance;
    if (res.hit && res.penetration > maxPen) {
      maxPen = res.penetration;
      bestHit = true;
      bestId = res.buttressId;
      bestNormal.copy(res.normal);
    }
  }
  return {
    hit: bestHit,
    penetration: maxPen,
    clearance: minClearance,
    normal: bestNormal,
    buttressId: bestId
  };
}
function getActiveBoulders(levelOverride) {
  const lvl = levelOverride ?? activeLevel;
  if (lvl === "summit") return SUMMIT_BOULDER_SPECS;
  if (lvl === "beach") return BEACH_ROCK_SPECS;
  return BOULDER_SPECS;
}
function getActiveLogs(levelOverride) {
  const lvl = levelOverride ?? activeLevel;
  if (lvl === "pass") return PASS_LOG_SPECS;
  if (lvl === "beach") return BEACH_DRIFTWOOD_SPECS;
  return [];
}
function sampleSingleBoulder(b, point, radius, levelOverride) {
  const lvl = levelOverride ?? activeLevel;
  const by = getTerrainHeight(b.x, b.z, lvl) + b.radiusY * 0.35;
  const dx = point.x - b.x;
  const dy = point.y - by;
  const dz = point.z - b.z;
  const maxR = Math.max(b.radiusX, b.radiusY, b.radiusZ) + radius + 1;
  if (Math.abs(dx) > maxR || Math.abs(dz) > maxR || Math.abs(dy) > maxR) {
    return { hit: false, penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0), boulderId: -1 };
  }
  const cosR = Math.cos(b.rotY);
  const sinR = Math.sin(b.rotY);
  const lx = dx * cosR - dz * sinR;
  const lz = dx * sinR + dz * cosR;
  const ly = dy;
  const nx = lx / b.radiusX;
  const ny = ly / b.radiusY;
  const nz = lz / b.radiusZ;
  const normDist = Math.sqrt(nx * nx + ny * ny + nz * nz);
  if (normDist < 1e-4) {
    return { hit: true, penetration: b.radiusX, clearance: 0, normal: new THREE.Vector3(0, 1, 0), boulderId: b.id };
  }
  const surfX = nx / normDist * b.radiusX * 0.94;
  const surfY = ny / normDist * b.radiusY * 0.94;
  const surfZ = nz / normDist * b.radiusZ * 0.94;
  const surfDist = Math.sqrt(surfX * surfX + surfY * surfY + surfZ * surfZ);
  const ptDist = Math.sqrt(lx * lx + ly * ly + lz * lz);
  const clearance = ptDist - surfDist - radius;
  if (clearance < 0) {
    const gLx = lx / (b.radiusX * b.radiusX);
    const gLy = ly / (b.radiusY * b.radiusY);
    const gLz = lz / (b.radiusZ * b.radiusZ);
    const normal = new THREE.Vector3(gLx * cosR + gLz * sinR, gLy, -gLx * sinR + gLz * cosR).normalize();
    return {
      hit: true,
      penetration: -clearance,
      clearance,
      normal,
      boulderId: b.id
    };
  }
  return { hit: false, penetration: 0, clearance, normal: new THREE.Vector3(0, 1, 0), boulderId: -1 };
}
function sampleBoulderCollision(point, radius) {
  const boulders = getActiveBoulders();
  let bestHit = false;
  let maxPen = 0;
  let minClearance = Infinity;
  let bestId = -1;
  const bestNormal = new THREE.Vector3(0, 1, 0);
  for (const b of boulders) {
    const res = sampleSingleBoulder(b, point, radius, activeLevel);
    if (res.clearance < minClearance) minClearance = res.clearance;
    if (res.hit && res.penetration > maxPen) {
      maxPen = res.penetration;
      bestHit = true;
      bestId = res.boulderId;
      bestNormal.copy(res.normal);
    }
  }
  return {
    hit: bestHit,
    penetration: maxPen,
    clearance: minClearance,
    normal: bestNormal,
    boulderId: bestId
  };
}
function createTreeHazards() {
  const coords = [
    // Near overlook reference pines: closest canopy edge is ~6.0m–6.2m from HANDS_ORIGIN [0, 15.2, 23.4]
    [-5.6, 18, 0.68],
    [5.8, 18, 0.7],
    // Mid-range & pass-flank pine hazards
    [-16.5, 11.5, 1.05],
    [-19.5, 3, 1.18],
    [-15.5, -5, 1],
    [-21, -14, 1.25],
    [-14.5, -22, 0.95],
    [-24, 14, 1.1],
    [16.5, 10.5, 1.08],
    [20, 2.5, 1.22],
    [15.8, -6.5, 0.98],
    [21.5, -15.5, 1.2],
    [14.2, -23.5, 1.05],
    [24.5, 15, 1.15],
    [-10.5, -10.5, 0.92],
    [11, -11.5, 0.94],
    [-12, -28, 1.15],
    [12.5, -29, 1.12],
    [-26, -25, 1.3],
    [26, -24, 1.3],
    [-18, 21, 0.95],
    [18.5, 20.5, 0.98],
    // Additional pass-corridor & ledge pines for richer flight-corridor slalom
    [-9.8, 12.2, 0.86],
    [10.2, 11.6, 0.88],
    [-12.6, 4.2, 0.96],
    [13, 3.6, 0.95],
    [-8.6, -2.8, 0.88],
    [9, -3.4, 0.9],
    [-13.8, -14.8, 1.08],
    [14, -15.6, 1.05],
    [-7.6, -20.5, 0.94],
    [8, -21.5, 0.96],
    [-16.5, -32, 1.18],
    [16.8, -33.5, 1.15],
    [-22.2, 6.8, 1.14],
    [22.6, 6.2, 1.16],
    // Deep valley pines (all collidable in 3D!)
    [-6, -34, 1.1],
    [7, -38, 1.2],
    [-14, -44, 1.3],
    [15, -48, 1.25],
    [-4, -52, 1.15],
    [9, -58, 1.35],
    [-11, -64, 1.2],
    [3, -68, 1.4],
    [-18, -56, 1.3],
    [19, -59, 1.3]
  ];
  return coords.map(([x, z, scale], id) => {
    const y = getTerrainHeight(x, z, "pass") - 0.15;
    const height = 7.8 * scale;
    const canopyRadius = 2.25 * scale;
    return {
      id,
      position: [x, y, z],
      canopyCenter: [x, y + height * 0.56, z],
      canopyRadius,
      height,
      scale
    };
  });
}
function createSummitTreeHazards() {
  const coords = [
    [-15.5, 15.8, 0.66],
    [16, 15.2, 0.68],
    [-21.2, 6.2, 0.78],
    [21.6, 5.6, 0.8],
    [-18.2, -5.2, 0.74],
    [18.8, -4.8, 0.76],
    [-12.2, -12.4, 0.7],
    [12.6, -11.8, 0.72],
    [-25.4, 14.2, 0.84],
    [25.6, 13.6, 0.86],
    [-23.2, -13.8, 0.82],
    [23.8, -13.4, 0.84]
  ];
  return coords.map(([x, z, scale], id) => {
    const y = getTerrainHeight(x, z, "summit") - 0.14;
    const height = 7.8 * scale;
    const canopyRadius = 2.25 * scale;
    return {
      id,
      position: [x, y, z],
      canopyCenter: [x, y + height * 0.56, z],
      canopyRadius,
      height,
      scale
    };
  });
}
var TREE_HAZARDS = createTreeHazards();
var SUMMIT_TREE_HAZARDS = createSummitTreeHazards();
function getActiveTrees(levelOverride) {
  const lvl = levelOverride ?? activeLevel;
  if (lvl === "summit") return SUMMIT_TREE_HAZARDS;
  if (lvl === "pass") return TREE_HAZARDS;
  return [];
}
function getBeachShoreZ(x) {
  return -8.5 + Math.sin(x * 0.045) * 1.6 + Math.cos(x * 0.022) * 0.9;
}
function isOverBeachWater(x, z) {
  return activeLevel === "beach" && getTerrainHeight(x, z, "beach") <= BEACH_WATER_Y + 0.03;
}
function getPalmLocalTrunkCenter(t) {
  const lx = Math.sin(t * Math.PI * 0.65) * 1.15;
  const ly = t * 7.2;
  const lz = -Math.sin(t * Math.PI * 0.35) * 0.25;
  return [lx, ly, lz];
}
function palmLocalToWorld(palm, lx, ly, lz) {
  const cosR = Math.cos(palm.rotY);
  const sinR = Math.sin(palm.rotY);
  const wx = palm.x + (lx * cosR + lz * sinR) * palm.scale;
  const wy = palm.y + ly * palm.scale;
  const wz = palm.z + (-lx * sinR + lz * cosR) * palm.scale;
  return [wx, wy, wz];
}
function createPalmSpecs() {
  const raw = [
    // Flanking foreground / mid-beach palms (within flying & line-snagging range!)
    [-11.8, 17.5, 0.96, 0.55],
    [12.2, 16.8, 1.02, 2.55],
    [-15.6, 8.2, 1.08, -0.35],
    [15.4, 7.6, 1.05, 3.45],
    [-19.8, 1.8, 1.12, 0.25],
    [19.5, 2.2, 1.1, 2.85],
    // Additional mid-beach & shoreline palms for wider coastal flight corridor
    [-9.8, 13.2, 0.9, 1.15],
    [10.2, 12.8, 0.94, 3.85],
    [-13.4, 2.6, 1.02, -0.75],
    [13.8, 2, 1, 2.15],
    [-17.8, 20.6, 1.06, 0.4],
    [18.2, 20, 1.08, 3.25],
    [-23.6, 5.4, 1.14, 1.55],
    [24, 4.8, 1.12, 4.25],
    [-31.8, 10.2, 1.2, -0.2],
    [32.2, 9.6, 1.18, 2.9],
    // Boardwalk / upper beach promenade grove
    [-21.5, 24.5, 1.15, 0.9],
    [-13.5, 27.2, 1.04, 1.35],
    [-6.8, 31.3, 0.98, -0.8],
    [7.2, 31.5, 1.02, 2.1],
    [14.2, 27, 1.08, 3.9],
    [22, 24, 1.16, 4.6],
    // Outer coastal flanks
    [-26.5, 13.5, 1.18, 0.1],
    [26.2, 13, 1.14, 3.1],
    [-25, -2.5, 1.06, -0.5],
    [25.5, -2, 1.08, 2.65],
    [-29.5, 20.5, 1.22, 1.7],
    [29.8, 20, 1.2, 4.9]
  ];
  return raw.map(([x, z, scale, rotY], id) => {
    const y = getTerrainHeight(x, z, "beach") - 0.12;
    const crownCenter = palmLocalToWorld({ x, y, z, scale, rotY }, 1.0247, 7.08, -0.2228);
    return {
      id,
      x,
      z,
      y,
      scale,
      rotY,
      crownCenter,
      canopyRadius: 3.15 * scale
    };
  });
}
var PALM_SPECS = createPalmSpecs();
function createUmbrellaSpecs() {
  const raw = [
    [-9.2, 11.8, 1, 0.35, 14701886, 2861237],
    [9.6, 11.2, 1, -0.55, 2398888, 15906891],
    [-16.2, 15.8, 1.05, 0.85, 15244077, 3907192],
    [16.5, 15.2, 1.02, -0.95, 14044516, 2789304],
    [-13, 3.8, 0.96, 0.2, 3054714, 15232074],
    [13.4, 3.4, 0.98, -0.3, 14637116, 4040888],
    [-22.2, 7.5, 1.04, 0.65, 15114546, 2918814],
    // Additional shoreline & wider-wing umbrellas
    [-6.6, 6.2, 0.96, 0.45, 2790576, 15699786],
    [6.9, 5.8, 0.98, -0.4, 14901836, 4567180],
    [-11.4, -1.2, 0.95, 0.15, 15574580, 3047331],
    [11.8, -1.6, 0.97, -0.25, 14241398, 15778381],
    [-19.4, 11.6, 1.02, 0.72, 3316856, 15231564],
    [19.8, 11, 1.04, -0.68, 14637629, 2860211],
    [22.6, 7.2, 1.03, -0.5, 2725544, 15906891],
    [-26, 16.5, 1.05, 0.9, 15244334, 3839098]
  ];
  return raw.map(([x, z, scale, rotY, stripeColorHex, towelColorHex], id) => ({
    id,
    x,
    z,
    y: getTerrainHeight(x, z, "beach") - 0.04,
    scale,
    rotY,
    stripeColorHex,
    towelColorHex
  }));
}
var UMBRELLA_SPECS = createUmbrellaSpecs();
var BEACHGOER_SPECS = [
  // Shoreline strollers
  { id: 0, startX: -22, endX: 20, baseZ: -4.2, zWaveAmp: 0.7, speed: 1.35, initialPhase: 0.18, shirtColorHex: 15690839, shortsColorHex: 2973565, scale: 1 },
  { id: 1, startX: -18, endX: 24, baseZ: -2.6, zWaveAmp: 0.6, speed: 1.18, initialPhase: 0.64, shirtColorHex: 3319992, shortsColorHex: 14264412, scale: 0.96 },
  { id: 2, startX: -26, endX: 14, baseZ: -5.5, zWaveAmp: 0.5, speed: 1.48, initialPhase: 0.42, shirtColorHex: 15909198, shortsColorHex: 2911843, scale: 1.03 },
  { id: 3, startX: -12, endX: 26, baseZ: -1.2, zWaveAmp: 0.8, speed: 1.25, initialPhase: 0.82, shirtColorHex: 15105686, shortsColorHex: 3824248, scale: 0.95 },
  // Mid-beach & boardwalk strollers
  { id: 4, startX: -24, endX: 24, baseZ: 28.4, zWaveAmp: 0.3, speed: 1.42, initialPhase: 0.12, shirtColorHex: 5092234, shortsColorHex: 3886435, scale: 1.02 },
  { id: 5, startX: -20, endX: 22, baseZ: 29.5, zWaveAmp: 0.25, speed: 1.28, initialPhase: 0.58, shirtColorHex: 15764555, shortsColorHex: 2841968, scale: 0.98 },
  { id: 6, startX: -14, endX: -5.5, baseZ: 14.5, zWaveAmp: 0.9, speed: 1.05, initialPhase: 0.35, shirtColorHex: 6458580, shortsColorHex: 14862218, scale: 0.97 },
  { id: 7, startX: 5.8, endX: 15, baseZ: 14.2, zWaveAmp: 0.85, speed: 1.12, initialPhase: 0.72, shirtColorHex: 10185671, shortsColorHex: 3694195, scale: 1.01 },
  // Additional lively coastal walkers across wider shoreline & mid-sand
  { id: 8, startX: -28, endX: -8, baseZ: 1.2, zWaveAmp: 0.75, speed: 1.22, initialPhase: 0.28, shirtColorHex: 15235914, shortsColorHex: 3168370, scale: 0.99 },
  { id: 9, startX: 8, endX: 28, baseZ: 1.6, zWaveAmp: 0.75, speed: 1.3, initialPhase: 0.7, shirtColorHex: 3715996, shortsColorHex: 14395744, scale: 1.01 },
  { id: 10, startX: -24, endX: -11, baseZ: 8.8, zWaveAmp: 0.65, speed: 1.08, initialPhase: 0.5, shirtColorHex: 15906116, shortsColorHex: 4017766, scale: 0.96 },
  { id: 11, startX: 11, endX: 25, baseZ: 8.4, zWaveAmp: 0.65, speed: 1.15, initialPhase: 0.24, shirtColorHex: 14247554, shortsColorHex: 3107428, scale: 1.02 },
  { id: 12, startX: -28, endX: 18, baseZ: -6.1, zWaveAmp: 0.45, speed: 1.38, initialPhase: 0.88, shirtColorHex: 6069216, shortsColorHex: 14729604, scale: 1 },
  { id: 13, startX: -16, endX: 26, baseZ: 22.8, zWaveAmp: 0.5, speed: 1.2, initialPhase: 0.14, shirtColorHex: 8832098, shortsColorHex: 3689826, scale: 0.98 }
];
var BEACHGOER_STATES = BEACHGOER_SPECS.map((spec) => {
  const x = THREE.MathUtils.lerp(spec.startX, spec.endX, spec.initialPhase);
  const z = spec.baseZ + Math.sin(x * 0.15 + spec.id) * spec.zWaveAmp;
  const dir = spec.id % 2 === 0 ? 1 : -1;
  return {
    id: spec.id,
    x,
    y: getTerrainHeight(x, z, "beach"),
    z,
    vx: dir * spec.speed,
    vz: 0,
    facingYaw: dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
    walkPhase: spec.id * 1.4,
    dir,
    radius: 0.4 * spec.scale,
    height: 1.84 * spec.scale,
    scale: spec.scale
  };
});
function resetBeachgoers() {
  for (let i = 0; i < BEACHGOER_SPECS.length; i++) {
    const spec = BEACHGOER_SPECS[i];
    const st = BEACHGOER_STATES[i];
    const x = THREE.MathUtils.lerp(spec.startX, spec.endX, spec.initialPhase);
    const z = spec.baseZ + Math.sin(x * 0.15 + spec.id) * spec.zWaveAmp;
    st.x = x;
    st.z = z;
    st.y = getTerrainHeight(x, z, "beach");
    st.dir = spec.id % 2 === 0 ? 1 : -1;
    st.vx = st.dir * spec.speed;
    st.vz = 0;
    st.facingYaw = st.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    st.walkPhase = spec.id * 1.4;
  }
}
function updateBeachgoers(dt) {
  if (activeLevel !== "beach") return;
  for (let i = 0; i < BEACHGOER_SPECS.length; i++) {
    const spec = BEACHGOER_SPECS[i];
    const st = BEACHGOER_STATES[i];
    const prevX = st.x;
    const prevZ = st.z;
    st.x += st.dir * spec.speed * dt;
    if (st.x >= spec.endX) {
      st.x = spec.endX;
      st.dir = -1;
    } else if (st.x <= spec.startX) {
      st.x = spec.startX;
      st.dir = 1;
    }
    st.z = spec.baseZ + Math.sin(st.x * 0.15 + spec.id) * spec.zWaveAmp;
    st.y = getTerrainHeight(st.x, st.z, "beach");
    const invDt = dt > 1e-4 ? 1 / dt : 60;
    st.vx = (st.x - prevX) * invDt;
    st.vz = (st.z - prevZ) * invDt;
    if (Math.hypot(st.vx, st.vz) > 0.05) {
      st.facingYaw = Math.atan2(st.vx, st.vz);
    }
    st.walkPhase += dt * spec.speed * 4.4;
  }
}
function sampleSinglePalm(palm, point, radius) {
  const s = palm.scale;
  const dx0 = point.x - palm.x;
  const dz0 = point.z - palm.z;
  const maxR = 4.6 * s + radius + 2.5;
  if (Math.abs(dx0) > maxR || Math.abs(dz0) > maxR || point.y < palm.y - radius || point.y > palm.y + 8.6 * s + radius) {
    return { hit: false, hitPart: "none", treeId: -1, penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  let bestHit = false;
  let hitPart = "none";
  let maxPen = 0;
  let minClearance = Infinity;
  const bestNormal = new THREE.Vector3(0, 1, 0);
  const trunkH = 7.2 * s;
  const tRaw = (point.y - palm.y) / Math.max(0.1, trunkH);
  const tClamped = THREE.MathUtils.clamp(tRaw, 0, 1);
  const [lx, ly, lz] = getPalmLocalTrunkCenter(tClamped);
  const [cx, cy, cz] = palmLocalToWorld(palm, lx, ly, lz);
  const dtx = point.x - cx;
  const dty = point.y - cy;
  const dtz = point.z - cz;
  const trunkDist = Math.sqrt(dtx * dtx + dty * dty + dtz * dtz);
  const trunkR = THREE.MathUtils.lerp(0.35, 0.16, tClamped) * s;
  const trunkClear = trunkDist - (trunkR + radius);
  if (trunkClear < minClearance) minClearance = trunkClear;
  if (trunkClear < 0 && -trunkClear > maxPen) {
    maxPen = -trunkClear;
    bestHit = true;
    hitPart = "trunk";
    bestNormal.set(dtx, dty, dtz);
    if (bestNormal.lengthSq() < 1e-5) bestNormal.set(1, 0, 0);
    else bestNormal.normalize();
  }
  const ccx = palm.crownCenter[0];
  const ccy = palm.crownCenter[1] - 0.12 * s;
  const ccz = palm.crownCenter[2];
  const rx = 3.18 * s;
  const ry = 1.25 * s;
  const dcX = point.x - ccx;
  const dcY = point.y - ccy;
  const dcZ = point.z - ccz;
  const nx = dcX / rx;
  const ny = dcY / ry;
  const nz = dcZ / rx;
  const normDist = Math.sqrt(nx * nx + ny * ny + nz * nz);
  if (normDist > 1e-4) {
    const sx = nx / normDist * rx;
    const sy = ny / normDist * ry;
    const sz = nz / normDist * rx;
    const surfDist = Math.sqrt(sx * sx + sy * sy + sz * sz);
    const ptDist = Math.sqrt(dcX * dcX + dcY * dcY + dcZ * dcZ);
    const canopyClear = ptDist - surfDist - radius;
    if (canopyClear < minClearance) minClearance = canopyClear;
    if (canopyClear < 0 && -canopyClear > maxPen) {
      maxPen = -canopyClear;
      bestHit = true;
      hitPart = "canopy";
      bestNormal.set(dcX / (rx * rx), dcY / (ry * ry), dcZ / (rx * rx));
      if (bestNormal.lengthSq() < 1e-5) bestNormal.set(0, 1, 0);
      else bestNormal.normalize();
    }
  } else {
    maxPen = ry + radius;
    bestHit = true;
    hitPart = "canopy";
    minClearance = -maxPen;
    bestNormal.set(0, 1, 0);
  }
  return {
    hit: bestHit,
    hitPart,
    treeId: bestHit ? palm.id : -1,
    penetration: maxPen,
    clearance: minClearance,
    normal: bestNormal
  };
}
function samplePalmCollision(point, radius) {
  if (activeLevel !== "beach") {
    return { hit: false, hitPart: "none", treeId: -1, penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  let bestHit = false;
  let hitPart = "none";
  let bestId = -1;
  let maxPen = 0;
  let minClearance = Infinity;
  const bestNormal = new THREE.Vector3(0, 1, 0);
  for (const palm of PALM_SPECS) {
    const res = sampleSinglePalm(palm, point, radius);
    if (res.clearance < minClearance) minClearance = res.clearance;
    if (res.hit && res.penetration > maxPen) {
      maxPen = res.penetration;
      bestHit = true;
      hitPart = res.hitPart;
      bestId = res.treeId;
      bestNormal.copy(res.normal);
    }
  }
  return {
    hit: bestHit,
    hitPart,
    treeId: bestId,
    penetration: maxPen,
    clearance: minClearance,
    normal: bestNormal
  };
}
function sampleSingleUmbrella(u, point, radius) {
  const s = u.scale;
  const dx = point.x - u.x;
  const dz = point.z - u.z;
  const maxR = 1.65 * s + radius + 1.5;
  if (Math.abs(dx) > maxR || Math.abs(dz) > maxR || point.y < u.y - radius || point.y > u.y + 2.65 * s + radius) {
    return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  let bestHit = false;
  let hitPart = "none";
  let maxPen = 0;
  let minClearance = Infinity;
  const bestNormal = new THREE.Vector3(0, 1, 0);
  const horizDist = Math.hypot(dx, dz);
  const clampedY = THREE.MathUtils.clamp(point.y, u.y, u.y + 2.45 * s);
  const dyP = point.y - clampedY;
  const poleDist = Math.sqrt(dx * dx + dyP * dyP + dz * dz);
  const poleClear = poleDist - (0.09 * s + radius);
  if (poleClear < minClearance) minClearance = poleClear;
  if (poleClear < 0 && -poleClear > maxPen) {
    maxPen = -poleClear;
    bestHit = true;
    hitPart = "trunk";
    bestNormal.set(dx, dyP, dz);
    if (bestNormal.lengthSq() < 1e-5) bestNormal.set(1, 0, 0);
    else bestNormal.normalize();
  }
  const botY = u.y + 1.88 * s;
  const topY = u.y + 2.5 * s;
  if (point.y >= botY - radius && point.y <= topY + radius) {
    const yIn = THREE.MathUtils.clamp(point.y, botY, topY);
    const frac = (yIn - botY) / Math.max(0.01, topY - botY);
    const coneR = 1.48 * s * (1 - frac * 0.82);
    const radialOver = horizDist - coneR;
    const vertOver = Math.max(botY - point.y, point.y - topY);
    const distToCanopy = radialOver > 0 && vertOver > 0 ? Math.sqrt(radialOver * radialOver + vertOver * vertOver) : Math.max(radialOver, vertOver);
    const canClear = distToCanopy - radius;
    if (canClear < minClearance) minClearance = canClear;
    if (canClear < 0 && -canClear > maxPen) {
      maxPen = -canClear;
      bestHit = true;
      hitPart = "canopy";
      if (horizDist > 1e-4) {
        bestNormal.set(dx / horizDist, 0.55, dz / horizDist).normalize();
      } else {
        bestNormal.set(0, 1, 0);
      }
    }
  }
  return {
    hit: bestHit,
    kind: bestHit ? "umbrella" : "none",
    id: bestHit ? u.id : -1,
    hitPart,
    penetration: maxPen,
    clearance: minClearance,
    normal: bestNormal
  };
}
function sampleUmbrellaCollision(point, radius) {
  if (activeLevel !== "beach") {
    return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  let best = { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  for (const u of UMBRELLA_SPECS) {
    const res = sampleSingleUmbrella(u, point, radius);
    if (res.clearance < best.clearance) best.clearance = res.clearance;
    if (res.hit && (!best.hit || res.penetration > best.penetration)) {
      best = res;
    }
  }
  return best;
}
function sampleSingleBeachgoer(p, point, radius) {
  const dx = point.x - p.x;
  const dz = point.z - p.z;
  const maxR = p.radius + radius + 1.2;
  if (Math.abs(dx) > maxR || Math.abs(dz) > maxR || point.y < p.y - radius || point.y > p.y + p.height + radius) {
    return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  const capBot = p.y + p.radius;
  const capTop = p.y + p.height - p.radius;
  const clampedY = THREE.MathUtils.clamp(point.y, capBot, capTop);
  const dy = point.y - clampedY;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const clearance = dist - (p.radius + radius);
  if (clearance < 0) {
    const normal = new THREE.Vector3(dx, dy * 0.4, dz);
    if (normal.lengthSq() < 1e-5) normal.set(1, 0, 0);
    else normal.normalize();
    return {
      hit: true,
      kind: "beachgoer",
      id: p.id,
      hitPart: "person",
      penetration: -clearance,
      clearance,
      normal
    };
  }
  return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance, normal: new THREE.Vector3(0, 1, 0) };
}
function sampleBeachgoerCollision(point, radius) {
  if (activeLevel !== "beach") {
    return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  let best = { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  for (const p of BEACHGOER_STATES) {
    const res = sampleSingleBeachgoer(p, point, radius);
    if (res.clearance < best.clearance) best.clearance = res.clearance;
    if (res.hit && (!best.hit || res.penetration > best.penetration)) {
      best = res;
    }
  }
  return best;
}
var PINE_TIERS = [
  [2.6, 1.45, 2.25],
  [4.1, 1.3, 1.85],
  [5.5, 1.15, 1.42],
  [6.8, 0.95, 0.92]
];
function sampleSingleTree(tree, point, radius) {
  const tx = tree.position[0];
  const ty = tree.position[1];
  const tz = tree.position[2];
  const s = tree.scale;
  const dx = point.x - tx;
  const dz = point.z - tz;
  const horizDistSq = dx * dx + dz * dz;
  const maxR = 2.4 * s + radius + 3;
  if (horizDistSq > maxR * maxR || point.y < ty - radius || point.y > ty + 8 * s + radius) {
    return { hit: false, hitPart: "none", treeId: -1, penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  let bestHit = false;
  let hitPart = "none";
  let maxPen = 0;
  let minClearance = Infinity;
  const bestNormal = new THREE.Vector3(0, 1, 0);
  const horizDist = Math.sqrt(horizDistSq);
  const trunkTop = ty + 6 * s;
  const clampedY = THREE.MathUtils.clamp(point.y, ty, trunkTop);
  const trunkFrac = (clampedY - ty) / Math.max(0.01, trunkTop - ty);
  const dyT = point.y - clampedY;
  const trunkDist = Math.sqrt(horizDistSq + dyT * dyT);
  const trunkR = THREE.MathUtils.lerp(0.34, 0.16, trunkFrac) * s;
  const trunkClearance = trunkDist - (trunkR + radius);
  if (trunkClearance < minClearance) minClearance = trunkClearance;
  if (trunkClearance < 0 && -trunkClearance > maxPen) {
    maxPen = -trunkClearance;
    bestHit = true;
    hitPart = "trunk";
    bestNormal.set(dx, dyT, dz);
    if (bestNormal.lengthSq() < 1e-5) bestNormal.set(1, 0, 0);
    else bestNormal.normalize();
  }
  for (const [tierCenterRel, tierHalfHRel, tierBaseRRel] of PINE_TIERS) {
    const centerY = ty + tierCenterRel * s;
    const halfH = tierHalfHRel * s;
    const botY = centerY - halfH;
    const topY = centerY + halfH;
    if (point.y < botY - radius || point.y > topY + radius) continue;
    const yInCone = THREE.MathUtils.clamp(point.y, botY, topY);
    const frac = (yInCone - botY) / Math.max(0.01, topY - botY);
    const coneR = tierBaseRRel * s * (1 - frac * 0.88);
    const radialOver = horizDist - coneR;
    const vertOver = Math.max(botY - point.y, point.y - topY);
    const distToCone = radialOver > 0 && vertOver > 0 ? Math.sqrt(radialOver * radialOver + vertOver * vertOver) : Math.max(radialOver, vertOver);
    const clearance = distToCone - radius;
    if (clearance < minClearance) minClearance = clearance;
    if (clearance < 0) {
      const pen = -clearance;
      if (pen > maxPen) {
        maxPen = pen;
        bestHit = true;
        hitPart = "canopy";
        const slopeY = tierBaseRRel * 0.88 / Math.max(0.1, 2 * tierHalfHRel);
        if (horizDist > 1e-4) {
          bestNormal.set(dx / horizDist, slopeY * 0.65, dz / horizDist).normalize();
        } else {
          bestNormal.set(0, 1, 0);
        }
      }
    }
  }
  return {
    hit: bestHit,
    hitPart,
    treeId: bestHit ? tree.id : -1,
    penetration: maxPen,
    clearance: minClearance,
    normal: bestNormal
  };
}
function sampleTreeCollision(point, radius) {
  const trees = getActiveTrees();
  if (trees.length === 0) {
    return { hit: false, hitPart: "none", treeId: -1, penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  let bestHit = false;
  let hitPart = "none";
  let bestTreeId = -1;
  let maxPen = 0;
  let minClearance = Infinity;
  const bestNormal = new THREE.Vector3(0, 1, 0);
  for (const tree of trees) {
    const res = sampleSingleTree(tree, point, radius);
    if (res.clearance < minClearance) minClearance = res.clearance;
    if (res.hit && res.penetration > maxPen) {
      maxPen = res.penetration;
      bestHit = true;
      hitPart = res.hitPart;
      bestTreeId = res.treeId;
      bestNormal.copy(res.normal);
    }
  }
  return {
    hit: bestHit,
    hitPart,
    treeId: bestTreeId,
    penetration: maxPen,
    clearance: minClearance,
    normal: bestNormal
  };
}
function sampleSinglePillar(p, point, radius) {
  const baseY = getTerrainHeight(p.x, p.z, "pass") - 0.6;
  const topY = baseY + p.height;
  const dx = point.x - p.x;
  const dz = point.z - p.z;
  const maxR = p.baseRadius * 1.18 + radius + 1.5;
  if (Math.abs(dx) > maxR || Math.abs(dz) > maxR || point.y < baseY - radius || point.y > topY + radius) {
    return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  const clampedY = THREE.MathUtils.clamp(point.y, baseY, topY);
  const frac = (clampedY - baseY) / Math.max(0.1, p.height);
  const cragMul = 1 + 0.08 * Math.sin(frac * Math.PI * 3 + p.rotY);
  const coneR = THREE.MathUtils.lerp(p.baseRadius, p.topRadius, frac) * cragMul;
  const horizDist = Math.hypot(dx, dz);
  const radialOver = horizDist - coneR;
  const vertOver = Math.max(baseY - point.y, point.y - topY);
  const distToSpire = radialOver > 0 && vertOver > 0 ? Math.sqrt(radialOver * radialOver + vertOver * vertOver) : Math.max(radialOver, vertOver);
  const clearance = distToSpire - radius;
  if (clearance < 0) {
    const normal = new THREE.Vector3(0, 1, 0);
    if (point.y > topY - 0.25 && horizDist < coneR * 0.9) {
      normal.set(0, 1, 0);
    } else if (horizDist > 1e-4) {
      const slopeY = (p.baseRadius - p.topRadius) / Math.max(0.5, p.height);
      normal.set(dx / horizDist, slopeY * 0.6, dz / horizDist).normalize();
    }
    return {
      hit: true,
      kind: "pillar",
      id: p.id,
      hitPart: "rock",
      penetration: -clearance,
      clearance,
      normal
    };
  }
  return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance, normal: new THREE.Vector3(0, 1, 0) };
}
function sampleRockPillarCollision(point, radius) {
  if (activeLevel !== "pass") {
    return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  let best = { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  for (const p of ROCK_PILLAR_SPECS) {
    const res = sampleSinglePillar(p, point, radius);
    if (res.clearance < best.clearance) best.clearance = res.clearance;
    if (res.hit && (!best.hit || res.penetration > best.penetration)) {
      best = res;
    }
  }
  return best;
}
function sampleSingleLog(log, point, radius, levelOverride) {
  const lvl = levelOverride ?? activeLevel;
  const halfLen = log.length * 0.5;
  const maxExt = halfLen + log.radius + radius + 1;
  const dx = point.x - log.x;
  const dz = point.z - log.z;
  if (Math.abs(dx) > maxExt || Math.abs(dz) > maxExt) {
    return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  const cosR = Math.cos(log.rotY);
  const sinR = Math.sin(log.rotY);
  const axX = cosR;
  const axZ = -sinR;
  const proj = THREE.MathUtils.clamp(dx * axX + dz * axZ, -halfLen, halfLen);
  const cx = log.x + axX * proj;
  const cz = log.z + axZ * proj;
  const cy = getTerrainHeight(cx, cz, lvl) + log.radius * 0.68;
  const rx = point.x - cx;
  const ry = point.y - cy;
  const rz = point.z - cz;
  const dist = Math.sqrt(rx * rx + ry * ry + rz * rz);
  const clearance = dist - (log.radius + radius);
  if (clearance < 0) {
    const normal = new THREE.Vector3(rx, ry, rz);
    if (normal.lengthSq() < 1e-5) normal.set(0, 1, 0);
    else normal.normalize();
    return {
      hit: true,
      kind: "log",
      id: log.id,
      hitPart: "trunk",
      penetration: -clearance,
      clearance,
      normal
    };
  }
  return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance, normal: new THREE.Vector3(0, 1, 0) };
}
function sampleFallenLogCollision(point, radius) {
  const logs = getActiveLogs();
  if (logs.length === 0) {
    return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  let best = { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  for (const log of logs) {
    const res = sampleSingleLog(log, point, radius, activeLevel);
    if (res.clearance < best.clearance) best.clearance = res.clearance;
    if (res.hit && (!best.hit || res.penetration > best.penetration)) {
      best = res;
    }
  }
  return best;
}
function sampleSingleSignpost(sp, point, radius) {
  const baseY = getTerrainHeight(sp.x, sp.z, "summit") - 0.05;
  const topY = baseY + sp.height;
  const dx = point.x - sp.x;
  const dz = point.z - sp.z;
  const maxR = 1.35 + radius + 1;
  if (Math.abs(dx) > maxR || Math.abs(dz) > maxR || point.y < baseY - radius || point.y > topY + 0.4 + radius) {
    return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  let bestHit = false;
  let maxPen = 0;
  let minClearance = Infinity;
  const bestNormal = new THREE.Vector3(0, 1, 0);
  const cairnY = baseY + 0.24;
  const dcY = point.y - cairnY;
  const cairnDist = Math.sqrt(dx * dx + dcY * dcY + dz * dz);
  const cairnClear = cairnDist - (0.56 + radius);
  if (cairnClear < minClearance) minClearance = cairnClear;
  if (cairnClear < 0 && -cairnClear > maxPen) {
    maxPen = -cairnClear;
    bestHit = true;
    bestNormal.set(dx, dcY, dz);
    if (bestNormal.lengthSq() < 1e-5) bestNormal.set(0, 1, 0);
    else bestNormal.normalize();
  }
  const clampedY = THREE.MathUtils.clamp(point.y, baseY, topY);
  const dyP = point.y - clampedY;
  const postDist = Math.sqrt(dx * dx + dyP * dyP + dz * dz);
  const postClear = postDist - (0.14 + radius);
  if (postClear < minClearance) minClearance = postClear;
  if (postClear < 0 && -postClear > maxPen) {
    maxPen = -postClear;
    bestHit = true;
    bestNormal.set(dx, dyP, dz);
    if (bestNormal.lengthSq() < 1e-5) bestNormal.set(1, 0, 0);
    else bestNormal.normalize();
  }
  const signY = topY - 0.52;
  const cosR = Math.cos(sp.rotY);
  const sinR = Math.sin(sp.rotY);
  const proj = THREE.MathUtils.clamp(dx * cosR - dz * sinR, -0.82, 0.82);
  const sx = sp.x + cosR * proj;
  const sz = sp.z - sinR * proj;
  const dsx = point.x - sx;
  const dsy = point.y - signY;
  const dsz = point.z - sz;
  const signDist = Math.sqrt(dsx * dsx + dsy * dsy + dsz * dsz);
  const signClear = signDist - (0.26 + radius);
  if (signClear < minClearance) minClearance = signClear;
  if (signClear < 0 && -signClear > maxPen) {
    maxPen = -signClear;
    bestHit = true;
    bestNormal.set(dsx, dsy, dsz);
    if (bestNormal.lengthSq() < 1e-5) bestNormal.set(0, 1, 0);
    else bestNormal.normalize();
  }
  return {
    hit: bestHit,
    kind: bestHit ? "signpost" : "none",
    id: bestHit ? sp.id : -1,
    hitPart: bestHit ? "trunk" : "none",
    penetration: maxPen,
    clearance: minClearance,
    normal: bestNormal
  };
}
function sampleSignpostCollision(point, radius) {
  if (activeLevel !== "summit") {
    return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  let best = { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  for (const sp of SIGNPOST_SPECS) {
    const res = sampleSingleSignpost(sp, point, radius);
    if (res.clearance < best.clearance) best.clearance = res.clearance;
    if (res.hit && (!best.hit || res.penetration > best.penetration)) {
      best = res;
    }
  }
  return best;
}
function sampleSingleTower(t, point, radius) {
  const s = t.scale;
  const baseY = getTerrainHeight(t.x, t.z, "beach") - 0.1;
  const dx = point.x - t.x;
  const dz = point.z - t.z;
  const maxR = 2.6 * s + radius + 1.5;
  if (Math.abs(dx) > maxR || Math.abs(dz) > maxR || point.y < baseY - radius || point.y > baseY + 6.2 * s + radius) {
    return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  const cosR = Math.cos(t.rotY);
  const sinR = Math.sin(t.rotY);
  const lx = dx * cosR - dz * sinR;
  const lz = dx * sinR + dz * cosR;
  const ly = point.y - baseY;
  let bestHit = false;
  let maxPen = 0;
  let minClearance = Infinity;
  const bestNormalLocal = new THREE.Vector3(0, 1, 0);
  const testBox = (cx, cy, cz, hx, hy, hz) => {
    const qx = Math.abs(lx - cx) - hx;
    const qy = Math.abs(ly - cy) - hy;
    const qz = Math.abs(lz - cz) - hz;
    const outX = Math.max(qx, 0);
    const outY = Math.max(qy, 0);
    const outZ = Math.max(qz, 0);
    const dist = outX > 0 || outY > 0 || outZ > 0 ? Math.sqrt(outX * outX + outY * outY + outZ * outZ) : Math.max(qx, qy, qz);
    const clearance = dist - radius;
    if (clearance < minClearance) minClearance = clearance;
    if (clearance < 0 && -clearance > maxPen) {
      maxPen = -clearance;
      bestHit = true;
      if (outX > 0 || outY > 0 || outZ > 0) {
        bestNormalLocal.set(
          Math.sign(lx - cx) * outX,
          Math.sign(ly - cy) * outY,
          Math.sign(lz - cz) * outZ
        ).normalize();
      } else {
        if (qx >= qy && qx >= qz) bestNormalLocal.set(Math.sign(lx - cx) || 1, 0, 0);
        else if (qy >= qx && qy >= qz) bestNormalLocal.set(0, Math.sign(ly - cy) || 1, 0);
        else bestNormalLocal.set(0, 0, Math.sign(lz - cz) || 1);
      }
    }
  };
  testBox(0, 1.35 * s, 0, 1.45 * s, 1.35 * s, 1.45 * s);
  testBox(0, 3.88 * s, 0, 1.65 * s, 1.18 * s, 1.65 * s);
  testBox(0, 5.45 * s, 0, 1.85 * s, 0.48 * s, 1.85 * s);
  if (bestHit) {
    const normal = new THREE.Vector3(
      bestNormalLocal.x * cosR + bestNormalLocal.z * sinR,
      bestNormalLocal.y,
      -bestNormalLocal.x * sinR + bestNormalLocal.z * cosR
    ).normalize();
    return {
      hit: true,
      kind: "tower",
      id: t.id,
      hitPart: "trunk",
      penetration: maxPen,
      clearance: minClearance,
      normal
    };
  }
  return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: minClearance, normal: new THREE.Vector3(0, 1, 0) };
}
function sampleLifeguardTowerCollision(point, radius) {
  if (activeLevel !== "beach") {
    return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  let best = { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  for (const t of LIFEGUARD_TOWER_SPECS) {
    const res = sampleSingleTower(t, point, radius);
    if (res.clearance < best.clearance) best.clearance = res.clearance;
    if (res.hit && (!best.hit || res.penetration > best.penetration)) {
      best = res;
    }
  }
  return best;
}
function getObstacleCenter(kind, id, atY, out = new THREE.Vector3()) {
  if (kind === "tree") {
    const t = getActiveTrees()[id];
    if (t) return out.set(t.position[0], atY, t.position[2]);
  } else if (kind === "boulder") {
    const b = getActiveBoulders()[id];
    if (b) return out.set(b.x, getTerrainHeight(b.x, b.z, activeLevel) + b.radiusY * 0.35, b.z);
  } else if (kind === "cliff") {
    const c = BUTTRESS_SPECS[id];
    if (c) return out.set(c.x, atY, c.z);
  } else if (kind === "pillar") {
    const p = ROCK_PILLAR_SPECS[id];
    if (p) return out.set(p.x, atY, p.z);
  } else if (kind === "log") {
    const l = getActiveLogs()[id];
    if (l) return out.set(l.x, getTerrainHeight(l.x, l.z, activeLevel) + l.radius * 0.68, l.z);
  } else if (kind === "signpost") {
    const sp = SIGNPOST_SPECS[id];
    if (sp) return out.set(sp.x, atY, sp.z);
  } else if (kind === "tower") {
    const t = LIFEGUARD_TOWER_SPECS[id];
    if (t) return out.set(t.x, atY, t.z);
  } else if (kind === "palm") {
    const p = PALM_SPECS[id];
    if (p) {
      const tClamped = THREE.MathUtils.clamp((atY - p.y) / Math.max(0.1, 7.2 * p.scale), 0, 1);
      const [lx, ly, lz] = getPalmLocalTrunkCenter(tClamped);
      const [wx, , wz] = palmLocalToWorld(p, lx, ly, lz);
      return out.set(wx, atY, wz);
    }
  } else if (kind === "umbrella") {
    const u = UMBRELLA_SPECS[id];
    if (u) return out.set(u.x, atY, u.z);
  } else if (kind === "beachgoer") {
    const bg = BEACHGOER_STATES[id];
    if (bg) return out.set(bg.x, atY, bg.z);
  }
  return out.set(0, atY, 0);
}
function getObstacleWrapRadius(kind, id, atY) {
  if (kind === "tree") {
    const t = getActiveTrees()[id];
    if (!t) return 0.5;
    const relY = (atY - t.position[1]) / Math.max(0.1, t.scale);
    if (relY < 1.3) return 0.36 * t.scale;
    const frac = THREE.MathUtils.clamp((relY - 1.15) / 6.6, 0, 1);
    return THREE.MathUtils.lerp(1.45, 0.45, frac) * t.scale;
  }
  if (kind === "palm") {
    const p = PALM_SPECS[id];
    if (!p) return 0.5;
    const relY = (atY - p.y) / Math.max(0.1, p.scale);
    return relY > 5.7 ? 2.15 * p.scale : 0.32 * p.scale;
  }
  if (kind === "umbrella") {
    const u = UMBRELLA_SPECS[id];
    if (!u) return 0.4;
    const relY = (atY - u.y) / Math.max(0.1, u.scale);
    return relY > 1.8 ? 1.25 * u.scale : 0.14 * u.scale;
  }
  if (kind === "signpost") {
    return 0.35;
  }
  if (kind === "tower") {
    const t = LIFEGUARD_TOWER_SPECS[id];
    return t ? 1.75 * t.scale : 1.75;
  }
  if (kind === "pillar") {
    const p = ROCK_PILLAR_SPECS[id];
    if (!p) return 1.5;
    const baseY = getTerrainHeight(p.x, p.z, "pass") - 0.6;
    const frac = THREE.MathUtils.clamp((atY - baseY) / Math.max(0.1, p.height), 0, 1);
    return THREE.MathUtils.lerp(p.baseRadius, p.topRadius, frac);
  }
  if (kind === "log") {
    const l = getActiveLogs()[id];
    return l ? l.radius * 1.2 : 0.5;
  }
  if (kind === "beachgoer") {
    const bg = BEACHGOER_STATES[id];
    return bg ? bg.radius : 0.4;
  }
  if (kind === "boulder") {
    const b = getActiveBoulders()[id];
    return b ? (b.radiusX + b.radiusZ) * 0.5 : 1.5;
  }
  const c = BUTTRESS_SPECS[id];
  return c ? c.radius * 0.85 : 8;
}
function sampleSingleObstacleCollision(kind, id, point, radius) {
  if (kind === "tree") {
    const tree = getActiveTrees()[id];
    if (!tree) {
      return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
    }
    const r2 = sampleSingleTree(tree, point, radius);
    return {
      hit: r2.hit,
      kind: r2.hit ? "tree" : "none",
      id: r2.treeId,
      hitPart: r2.hitPart,
      penetration: r2.penetration,
      clearance: r2.clearance,
      normal: r2.normal
    };
  }
  if (kind === "boulder") {
    const boulder = getActiveBoulders()[id];
    if (!boulder) {
      return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
    }
    const r2 = sampleSingleBoulder(boulder, point, radius, activeLevel);
    return {
      hit: r2.hit,
      kind: r2.hit ? "boulder" : "none",
      id: r2.boulderId,
      hitPart: r2.hit ? "rock" : "none",
      penetration: r2.penetration,
      clearance: r2.clearance,
      normal: r2.normal
    };
  }
  if (kind === "log") {
    const log = getActiveLogs()[id];
    if (!log) {
      return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
    }
    return sampleSingleLog(log, point, radius, activeLevel);
  }
  if (kind === "signpost") {
    const sp = SIGNPOST_SPECS[id];
    if (!sp || activeLevel !== "summit") {
      return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
    }
    return sampleSingleSignpost(sp, point, radius);
  }
  if (kind === "pillar") {
    const p = ROCK_PILLAR_SPECS[id];
    if (!p || activeLevel !== "pass") {
      return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
    }
    return sampleSinglePillar(p, point, radius);
  }
  if (kind === "tower") {
    const t = LIFEGUARD_TOWER_SPECS[id];
    if (!t || activeLevel !== "beach") {
      return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
    }
    return sampleSingleTower(t, point, radius);
  }
  if (kind === "palm") {
    const palm = PALM_SPECS[id];
    if (!palm || activeLevel !== "beach") {
      return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
    }
    const r2 = sampleSinglePalm(palm, point, radius);
    return {
      hit: r2.hit,
      kind: r2.hit ? "palm" : "none",
      id: r2.treeId,
      hitPart: r2.hitPart,
      penetration: r2.penetration,
      clearance: r2.clearance,
      normal: r2.normal
    };
  }
  if (kind === "umbrella") {
    const u = UMBRELLA_SPECS[id];
    if (!u || activeLevel !== "beach") {
      return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
    }
    return sampleSingleUmbrella(u, point, radius);
  }
  if (kind === "beachgoer") {
    const bg = BEACHGOER_STATES[id];
    if (!bg || activeLevel !== "beach") {
      return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
    }
    return sampleSingleBeachgoer(bg, point, radius);
  }
  if (activeLevel !== "pass") {
    return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  const cliff = BUTTRESS_SPECS[id];
  if (!cliff) {
    return { hit: false, kind: "none", id: -1, hitPart: "none", penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  const r = sampleSingleCliff(cliff, point, radius);
  return {
    hit: r.hit,
    kind: r.hit ? "cliff" : "none",
    id: r.buttressId,
    hitPart: r.hit ? "rock" : "none",
    penetration: r.penetration,
    clearance: r.clearance,
    normal: r.normal
  };
}
function mergeObstacleHit(best, cand) {
  if (cand.hit && (!best.hit || cand.penetration > best.penetration)) {
    return { ...cand, clearance: Math.min(best.clearance, cand.clearance) };
  }
  if (cand.clearance < best.clearance) {
    best.clearance = cand.clearance;
  }
  return best;
}
function sampleAnyObstacleCollision(point, radius) {
  let best = {
    hit: false,
    kind: "none",
    id: -1,
    hitPart: "none",
    penetration: 0,
    clearance: Infinity,
    normal: new THREE.Vector3(0, 1, 0)
  };
  if (activeLevel === "summit") {
    const th2 = sampleTreeCollision(point, radius);
    best = mergeObstacleHit(best, {
      hit: th2.hit,
      kind: th2.hit ? "tree" : "none",
      id: th2.treeId,
      hitPart: th2.hitPart,
      penetration: th2.penetration,
      clearance: th2.clearance,
      normal: th2.normal
    });
    const bh2 = sampleBoulderCollision(point, radius);
    best = mergeObstacleHit(best, {
      hit: bh2.hit,
      kind: bh2.hit ? "boulder" : "none",
      id: bh2.boulderId,
      hitPart: bh2.hit ? "rock" : "none",
      penetration: bh2.penetration,
      clearance: bh2.clearance,
      normal: bh2.normal
    });
    best = mergeObstacleHit(best, sampleSignpostCollision(point, radius));
    return best;
  }
  if (activeLevel === "beach") {
    const ph = samplePalmCollision(point, radius);
    best = mergeObstacleHit(best, {
      hit: ph.hit,
      kind: ph.hit ? "palm" : "none",
      id: ph.treeId,
      hitPart: ph.hitPart,
      penetration: ph.penetration,
      clearance: ph.clearance,
      normal: ph.normal
    });
    best = mergeObstacleHit(best, sampleUmbrellaCollision(point, radius));
    best = mergeObstacleHit(best, sampleLifeguardTowerCollision(point, radius));
    const rh = sampleBoulderCollision(point, radius);
    best = mergeObstacleHit(best, {
      hit: rh.hit,
      kind: rh.hit ? "boulder" : "none",
      id: rh.boulderId,
      hitPart: rh.hit ? "rock" : "none",
      penetration: rh.penetration,
      clearance: rh.clearance,
      normal: rh.normal
    });
    best = mergeObstacleHit(best, sampleFallenLogCollision(point, radius));
    best = mergeObstacleHit(best, sampleBeachgoerCollision(point, radius));
    return best;
  }
  const th = sampleTreeCollision(point, radius);
  best = mergeObstacleHit(best, {
    hit: th.hit,
    kind: th.hit ? "tree" : "none",
    id: th.treeId,
    hitPart: th.hitPart,
    penetration: th.penetration,
    clearance: th.clearance,
    normal: th.normal
  });
  const bh = sampleBoulderCollision(point, radius);
  best = mergeObstacleHit(best, {
    hit: bh.hit,
    kind: bh.hit ? "boulder" : "none",
    id: bh.boulderId,
    hitPart: bh.hit ? "rock" : "none",
    penetration: bh.penetration,
    clearance: bh.clearance,
    normal: bh.normal
  });
  best = mergeObstacleHit(best, sampleRockPillarCollision(point, radius));
  best = mergeObstacleHit(best, sampleFallenLogCollision(point, radius));
  const ch = sampleCliffCollision(point, radius);
  best = mergeObstacleHit(best, {
    hit: ch.hit,
    kind: ch.hit ? "cliff" : "none",
    id: ch.buttressId,
    hitPart: ch.hit ? "rock" : "none",
    penetration: ch.penetration,
    clearance: ch.clearance,
    normal: ch.normal
  });
  return best;
}
var PILOT_START = [0, getTerrainHeight(0, 23.4, "pass"), 23.4];
var PILOT_BOUNDS = {
  minX: -32,
  maxX: 32,
  minZ: -32,
  maxZ: 42
};
var BEACH_PILOT_MAX_Z = 29.6;
var SUMMIT_PLATEAU_CENTER_Z = 8;
var SUMMIT_PLATEAU_MAX_R = 39.5;
function resolvePilotCollision(pilotPos, pilotVel, radius = 0.65) {
  const maxZBound = activeLevel === "beach" ? BEACH_PILOT_MAX_Z : PILOT_BOUNDS.maxZ;
  if (pilotPos.x < PILOT_BOUNDS.minX) {
    pilotPos.x = PILOT_BOUNDS.minX;
    if (pilotVel.x < 0) pilotVel.x = 0;
  } else if (pilotPos.x > PILOT_BOUNDS.maxX) {
    pilotPos.x = PILOT_BOUNDS.maxX;
    if (pilotVel.x > 0) pilotVel.x = 0;
  }
  const minZ = activeLevel === "beach" ? Math.max(BEACH_PILOT_MIN_Z, getBeachShoreZ(pilotPos.x) - 1.45) : PILOT_BOUNDS.minZ;
  if (pilotPos.z < minZ) {
    pilotPos.z = minZ;
    if (pilotVel.z < 0) pilotVel.z = 0;
  } else if (pilotPos.z > maxZBound) {
    pilotPos.z = maxZBound;
    if (pilotVel.z > 0) pilotVel.z = 0;
  }
  if (activeLevel === "summit") {
    const sdx = pilotPos.x;
    const sdz = pilotPos.z - SUMMIT_PLATEAU_CENTER_Z;
    const sDist = Math.hypot(sdx, sdz);
    if (sDist > SUMMIT_PLATEAU_MAX_R && sDist > 1e-4) {
      const ux = sdx / sDist;
      const uz = sdz / sDist;
      pilotPos.x = ux * SUMMIT_PLATEAU_MAX_R;
      pilotPos.z = SUMMIT_PLATEAU_CENTER_Z + uz * SUMMIT_PLATEAU_MAX_R;
      const vn = pilotVel.x * ux + pilotVel.z * uz;
      if (vn > 0) {
        pilotVel.x -= vn * ux;
        pilotVel.z -= vn * uz;
      }
    }
  }
  pilotPos.y = getTerrainHeight(pilotPos.x, pilotPos.z);
  const sampleHeights = [0.42, 1, 1.55];
  const samplePt = new THREE.Vector3();
  const pushOut = (nx, nz, amount) => {
    const len = Math.hypot(nx, nz);
    if (len < 1e-4) return;
    const ux = nx / len;
    const uz = nz / len;
    pilotPos.x += ux * amount;
    pilotPos.z += uz * amount;
    const vn = pilotVel.x * ux + pilotVel.z * uz;
    if (vn < 0) {
      pilotVel.x -= vn * ux;
      pilotVel.z -= vn * uz;
    }
    pilotPos.y = getTerrainHeight(pilotPos.x, pilotPos.z);
  };
  for (let iter = 0; iter < 6; iter++) {
    let anyHit = false;
    if (activeLevel === "summit") {
      for (const hOff of sampleHeights) {
        samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
        for (const tree of SUMMIT_TREE_HAZARDS) {
          const treeHit = sampleSingleTree(tree, samplePt, radius);
          if (treeHit.hit) {
            pushOut(treeHit.normal.x, treeHit.normal.z, treeHit.penetration + 5e-3);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }
        for (const boulder of SUMMIT_BOULDER_SPECS) {
          const boulderHit = sampleSingleBoulder(boulder, samplePt, radius, "summit");
          if (boulderHit.hit) {
            pushOut(boulderHit.normal.x, boulderHit.normal.z, boulderHit.penetration + 6e-3);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }
        for (const sp of SIGNPOST_SPECS) {
          const spHit = sampleSingleSignpost(sp, samplePt, radius);
          if (spHit.hit) {
            pushOut(spHit.normal.x, spHit.normal.z, spHit.penetration + 6e-3);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }
      }
    } else if (activeLevel === "pass") {
      for (const hOff of sampleHeights) {
        samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
        for (const tree of TREE_HAZARDS) {
          const treeHit = sampleSingleTree(tree, samplePt, radius);
          if (treeHit.hit) {
            pushOut(treeHit.normal.x, treeHit.normal.z, treeHit.penetration + 5e-3);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }
        for (const boulder of BOULDER_SPECS) {
          const boulderHit = sampleSingleBoulder(boulder, samplePt, radius, "pass");
          if (boulderHit.hit) {
            pushOut(boulderHit.normal.x, boulderHit.normal.z, boulderHit.penetration + 6e-3);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }
        for (const pillar of ROCK_PILLAR_SPECS) {
          const pHit = sampleSinglePillar(pillar, samplePt, radius);
          if (pHit.hit) {
            pushOut(pHit.normal.x, pHit.normal.z, pHit.penetration + 6e-3);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }
        for (const log of PASS_LOG_SPECS) {
          const lHit = sampleSingleLog(log, samplePt, radius, "pass");
          if (lHit.hit) {
            pushOut(lHit.normal.x, lHit.normal.z, lHit.penetration + 6e-3);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }
        for (const cliff of BUTTRESS_SPECS) {
          const cliffHit = sampleSingleCliff(cliff, samplePt, radius);
          if (cliffHit.hit) {
            pushOut(cliffHit.normal.x, cliffHit.normal.z, cliffHit.penetration + 8e-3);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }
      }
    } else if (activeLevel === "beach") {
      for (const hOff of sampleHeights) {
        samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
        for (const palm of PALM_SPECS) {
          const palmHit = sampleSinglePalm(palm, samplePt, radius);
          if (palmHit.hit) {
            pushOut(palmHit.normal.x, palmHit.normal.z, palmHit.penetration + 6e-3);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }
        for (const u of UMBRELLA_SPECS) {
          const uHit = sampleSingleUmbrella(u, samplePt, radius);
          if (uHit.hit) {
            pushOut(uHit.normal.x, uHit.normal.z, uHit.penetration + 6e-3);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }
        for (const tower of LIFEGUARD_TOWER_SPECS) {
          const tHit = sampleSingleTower(tower, samplePt, radius);
          if (tHit.hit) {
            pushOut(tHit.normal.x, tHit.normal.z, tHit.penetration + 8e-3);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }
        for (const rock of BEACH_ROCK_SPECS) {
          const rHit = sampleSingleBoulder(rock, samplePt, radius, "beach");
          if (rHit.hit) {
            pushOut(rHit.normal.x, rHit.normal.z, rHit.penetration + 6e-3);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }
        for (const dw of BEACH_DRIFTWOOD_SPECS) {
          const dHit = sampleSingleLog(dw, samplePt, radius, "beach");
          if (dHit.hit) {
            pushOut(dHit.normal.x, dHit.normal.z, dHit.penetration + 6e-3);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }
        for (const bg of BEACHGOER_STATES) {
          const bgHit = sampleSingleBeachgoer(bg, samplePt, radius);
          if (bgHit.hit) {
            pushOut(bgHit.normal.x, bgHit.normal.z, bgHit.penetration + 8e-3);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }
      }
    }
    const tNorm = getTerrainNormal(pilotPos.x, pilotPos.z, _tmpNormal);
    if (tNorm.y < 0.66) {
      pushOut(tNorm.x, tNorm.z, (0.66 - tNorm.y) * 0.42);
      anyHit = true;
    }
    if (!anyHit) break;
  }
  pilotPos.x = THREE.MathUtils.clamp(pilotPos.x, PILOT_BOUNDS.minX, PILOT_BOUNDS.maxX);
  const finalMinZ = activeLevel === "beach" ? Math.max(BEACH_PILOT_MIN_Z, getBeachShoreZ(pilotPos.x) - 1.45) : PILOT_BOUNDS.minZ;
  pilotPos.z = THREE.MathUtils.clamp(pilotPos.z, finalMinZ, maxZBound);
  if (activeLevel === "summit") {
    const sdx = pilotPos.x;
    const sdz = pilotPos.z - SUMMIT_PLATEAU_CENTER_Z;
    const sDist = Math.hypot(sdx, sdz);
    if (sDist > SUMMIT_PLATEAU_MAX_R && sDist > 1e-4) {
      pilotPos.x = sdx / sDist * SUMMIT_PLATEAU_MAX_R;
      pilotPos.z = SUMMIT_PLATEAU_CENTER_Z + sdz / sDist * SUMMIT_PLATEAU_MAX_R;
    }
  }
  pilotPos.y = getTerrainHeight(pilotPos.x, pilotPos.z);
}

// src/physics/kiteSim.ts
var MS_TO_KTS = 1.943844;
var MS_TO_MPH = 2.236936;
function createEmptySnagState(lineLengthM) {
  return {
    active: false,
    severity: "none",
    obstacleKind: "none",
    obstacleId: -1,
    hitPart: "none",
    pivot: new THREE2.Vector3(),
    obstacleCenter: new THREE2.Vector3(),
    normal: new THREE2.Vector3(0, 1, 0),
    lastKiteAngle: 0,
    wrapAngleRad: 0,
    snagDuration: 0,
    tautLengthFromPilot: 0,
    freeLength: lineLengthM,
    foliageBreakTensionN: 28,
    cooldown: 0
  };
}
var KiteSimulation = class {
  // Live 3D Pilot Position, Velocity & Anchored Handle Origin
  pilotPos = new THREE2.Vector3(...getPilotStart());
  pilotVel = new THREE2.Vector3();
  hands = new THREE2.Vector3(...HANDS_ORIGIN);
  pilotMotionLabel = "Planted";
  screen = "title";
  gameMode = "regular";
  levelId = "summit";
  lineWeight = "medium";
  lineLengthId = "standard";
  kiteStatus = "flying";
  crashAttitude = "none";
  statusReason = "Soaring cleanly";
  // Progressive Play 3-Stage Tour State
  progressiveStageIndex = 0;
  // 0 = Summit Practice, 1 = Mountain Pass, 2 = Exotic Beach
  progressiveHighestUnlocked = 0;
  progressiveTourCompleted = false;
  progressiveStatus = "none";
  stageTimeRemainingSec = PROGRESSIVE_STAGES[0].timeLimitSec;
  stageFailHint = null;
  lineWeightSag = 0;
  kitePos = new THREE2.Vector3(0, 22, -1);
  kiteQuat = new THREE2.Quaternion();
  headingPsi = 0;
  // 0 = nose up, +PI/2 = right, -PI/2 = left
  airspeed = 8.2;
  sinkRateMs = 0;
  lineLengthM = LINE_LENGTH_SPECS.standard.meters;
  actualDistM = LINE_LENGTH_SPECS.standard.meters;
  bridlePitchDeg = 24;
  aoaDeg = 24;
  // Slack & 3D Trick Attitude
  slackAmount = 0;
  // 0 = taut, 1 = full slack
  pitchTipRad = 0;
  // 0 = upright, -PI/2 = Turtle, +PI/2 = Pancake/Axel, -PI = Fade
  flatSpinRad = 0;
  flatSpinVel = 0;
  pitchTipVel = 0;
  smoothedSteer = 0;
  // Clean Axel, Turtle & Freestyle Maneuver State Machine
  axelState = "none";
  axelDir = 1;
  axelProgressRad = 0;
  axelRecoverTimer = 0;
  turtleState = "none";
  turtleRecoverTimer = 0;
  turtleAge = 0;
  fadeAge = 0;
  prevSteerActive = false;
  lazySusanActive = false;
  lazySusanDir = 1;
  lazySusanProgressRad = 0;
  popBufferTimer = 0;
  turtleAssistTimer = 0;
  fadeAssistTimer = 0;
  prevPopSlack = false;
  // Physical Line Wraps & Per-Line 3D Obstacle Snag/Pivot State
  cumulativeTwistRad = 0;
  lineTwistTurns = 0;
  wrapCount = 0;
  lineSnagged = false;
  leftSnag = createEmptySnagState(LINE_LENGTH_SPECS.standard.meters);
  rightSnag = createEmptySnagState(LINE_LENGTH_SPECS.standard.meters);
  prevHandL = new THREE2.Vector3();
  prevHandR = new THREE2.Vector3();
  prevBridleL = new THREE2.Vector3();
  prevBridleR = new THREE2.Vector3();
  hasPrevLinePts = false;
  lineSnagWarnCooldown = 0;
  lineWearWarnShown = 0;
  // Tension, Line Integrity & Kite Condition
  tensionN = 28;
  leftTensionN = 14;
  rightTensionN = 14;
  effectiveMaxTensionN = LINE_SPECS.medium.maxTensionN;
  tensionRatio = 0.24;
  leftTear = 0;
  rightTear = 0;
  sparHealth = 1;
  // 0..1 carbon frame integrity
  leftLineHealth = 1;
  // 0..1 left line integrity
  rightLineHealth = 1;
  // 0..1 right line integrity
  // Wind Window & Environment
  windSpeed = 5.6;
  apparentWindSpeed = 5.6;
  windAzimuthDeg = 0;
  windVector = new THREE2.Vector3(0, 0.35, -5.6);
  windLabel = "Steady Breeze";
  windZone = "Power Zone";
  windAlignment = 0.92;
  windowAngleDeg = 23;
  inGustTunnelName = null;
  landingReady = false;
  // Score, Tricks & Combos
  score = 0;
  bestScore = 0;
  flightTimeSec = 0;
  bestTimeSec = 0;
  loopsCount = 0;
  gatesCleared = 0;
  goldenBirdsHit = 0;
  tricksCount = 0;
  landingsCount = 0;
  crashesCount = 0;
  comboCount = 0;
  bestCombo = 0;
  comboMultiplier = 1;
  bestComboMultiplier = 1;
  comboTimer = 0;
  recentTrick = null;
  trickSeqId = 0;
  // Rescue drone state
  droneActive = false;
  droneProgress = 0;
  dronePos = new THREE2.Vector3(0, 15.8, 22.6);
  rescueTargetPos = new THREE2.Vector3();
  rescueSnipFired = false;
  // Gates, Hazard Birds & Golden Point Birds
  gates = [];
  birds = [];
  goldenBirds = [];
  goldenBirdSpawnTimer = 2.6;
  goldenBirdIdCounter = 0;
  activePatternName = "Power Zone Figure-8";
  nextExpectedGateOrder = 0;
  patternIndex = 0;
  patternRespawnTimer = 0;
  patternIdleTimer = 0;
  patternAllInOrder = true;
  gateIdCounter = 0;
  prevKitePos = new THREE2.Vector3(0, 22, -1);
  // Settings
  settings = { ...DEFAULT_CONTROL_SETTINGS };
  // Internal timers, smoothers & trick detectors
  simTime = 0;
  overTensionTimer = 0;
  highStressTearTimer = 0;
  birdCooldown = 0;
  impactCooldown = 0;
  relaunchGraceTimer = 0;
  loopAccum = 0;
  prevTunnelName = null;
  kiteVelocity = new THREE2.Vector3(0, 2, 0);
  tunnelBoostSmooth = 0;
  tunnelTurbulenceSmooth = 0;
  smoothedRightShare = 0.5;
  lastValidRightAxis = new THREE2.Vector3(1, 0, 0);
  // Trick state trackers across all 3 kiting disciplines
  recentHighAirspeed = 0;
  recentHighAirspeedTimer = 0;
  snapStallCooldown = 0;
  snapStallHoldTimer = 0;
  axelSpinAccum = 0;
  halfAxelAwarded = false;
  axelAwarded = false;
  axelCooldown = 0;
  turtleHoldTimer = 0;
  turtleAwarded = false;
  turtleCooldown = 0;
  lazySusanSpinAccum = 0;
  lazySusanAwarded = false;
  lazySusanCooldown = 0;
  fadeHoldTimer = 0;
  fadeAwarded = false;
  fadeCooldown = 0;
  edgeStallTimer = 0;
  edgeStallCooldown = 0;
  groundPassTimer = 0;
  groundPassCooldown = 0;
  powerDiveTimer = 0;
  powerDiveCooldown = 0;
  fig8Dir = 0;
  fig8Timer = 0;
  fig8CenterCrossed = false;
  fig8TurnAccum = 0;
  fig8Cooldown = 0;
  skimTimer = 0;
  skimCooldowns = /* @__PURE__ */ new Map();
  wrapWarnShown = 0;
  landedTime = 0;
  landedFlat = false;
  relaunchHoldTimer = 0;
  input = {
    steer: 0,
    leftHandlePull: 0,
    rightHandlePull: 0,
    bridlePitchDelta: 0,
    moveForward: 0,
    moveStrafe: 0,
    sprint: false,
    backSprintBurst: false,
    pullFlare: false,
    popSlack: false,
    quickTrick: "none",
    deployDrone: false
  };
  gamepadConnected = false;
  gamepadName = null;
  callbacks;
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.syncHandsFromPilot();
    this.initBirds();
    this.initGoldenBirds();
    this.initGates();
    this.resetKiteState(false);
  }
  syncHandsFromPilot() {
    const dx = this.kitePos.x - this.pilotPos.x;
    const dz = this.kitePos.z - this.pilotPos.z;
    const hLen = Math.hypot(dx, dz);
    const fx = hLen > 0.25 ? dx / hLen : 0;
    const fz = hLen > 0.25 ? dz / hLen : -1;
    this.hands.set(this.pilotPos.x + fx * 0.42, this.pilotPos.y + 1.24, this.pilotPos.z + fz * 0.42);
  }
  initBirds() {
    const configs = [
      { cx: -2, cy: 23, cz: 0.5, rx: 10.5, rz: 6.5, ry: 2.4, speed: 0.48 },
      { cx: 2.5, cy: 26.5, cz: -2.5, rx: 11, rz: 7, ry: 2.2, speed: -0.44 },
      { cx: 0, cy: 20.5, cz: -4.5, rx: 9, rz: 5.5, ry: 1.9, speed: 0.54 },
      { cx: -3.5, cy: 25, cz: 3.5, rx: 8.5, rz: 6, ry: 2.1, speed: -0.5 },
      { cx: 3.5, cy: 22, cz: 2, rx: 9, rz: 6, ry: 2, speed: 0.46 },
      { cx: 0, cy: 29, cz: -7.5, rx: 12.5, rz: 7.5, ry: 2.6, speed: 0.38 }
    ];
    this.birds = configs.map((c, id) => ({
      id,
      position: new THREE2.Vector3(c.cx, c.cy, c.cz),
      velocity: new THREE2.Vector3(1, 0, 0),
      phase: id * 1.15,
      speed: c.speed,
      orbitCenter: new THREE2.Vector3(c.cx, c.cy, c.cz),
      rx: c.rx,
      rz: c.rz,
      ry: c.ry,
      flapPhase: id * 0.9
    }));
  }
  initGoldenBirds() {
    this.goldenBirds = Array.from({ length: 4 }, (_, idx) => ({
      id: idx,
      active: false,
      position: new THREE2.Vector3(0, -100, 0),
      velocity: new THREE2.Vector3(1, 0, 0),
      startPos: new THREE2.Vector3(0, -100, 0),
      endPos: new THREE2.Vector3(0, -100, 0),
      progress: 1,
      duration: 5,
      sizeScale: 1,
      depthM: 25,
      points: 350,
      flapPhase: idx * 1.3,
      bobPhase: idx * 1.7,
      bobAmp: 0.9
    }));
    this.goldenBirdSpawnTimer = 2.4;
  }
  getGateRadius() {
    return THREE2.MathUtils.clamp(this.lineLengthM * 0.135, 2.35, 4.35);
  }
  initGates() {
    this.patternIndex = 0;
    this.patternRespawnTimer = 0;
    this.patternIdleTimer = 0;
    this.spawnSkyPattern(0);
  }
  spawnSkyPattern(index) {
    const patterns = [
      {
        name: "Power Zone Figure-8",
        hueBase: 44,
        hueStep: 28,
        nodes: [
          { az: 0, el: 0.42 },
          { az: -0.34, el: 0.56 },
          { az: -0.44, el: 0.28 },
          { az: 0, el: 0.44 },
          { az: 0.34, el: 0.56 },
          { az: 0.44, el: 0.28 }
        ]
      },
      {
        name: "Center Diamond",
        hueBase: 188,
        hueStep: -28,
        nodes: [
          { az: 0, el: 0.24 },
          { az: -0.36, el: 0.46 },
          { az: 0, el: 0.72 },
          { az: 0.36, el: 0.46 },
          { az: 0, el: 0.46 }
        ]
      },
      {
        name: "Heart of the Window",
        hueBase: 162,
        hueStep: 24,
        nodes: [
          { az: -0.4, el: 0.32 },
          { az: -0.2, el: 0.56 },
          { az: 0, el: 0.36 },
          { az: 0.2, el: 0.56 },
          { az: 0.4, el: 0.32 }
        ]
      },
      {
        name: "Power Core Slalom",
        hueBase: 205,
        hueStep: -26,
        nodes: [
          { az: -0.38, el: 0.6 },
          { az: -0.18, el: 0.26 },
          { az: 0, el: 0.64 },
          { az: 0.18, el: 0.26 },
          { az: 0.38, el: 0.6 }
        ]
      },
      {
        name: "Centerline Spiral",
        hueBase: 36,
        hueStep: 36,
        nodes: [
          { az: -0.32, el: 0.26 },
          { az: 0.26, el: 0.36 },
          { az: 0.34, el: 0.58 },
          { az: -0.22, el: 0.66 },
          { az: 0, el: 0.44 }
        ]
      },
      {
        name: "Window Axis Chevron",
        hueBase: 145,
        hueStep: -24,
        nodes: [
          { az: -0.44, el: 0.28 },
          { az: -0.22, el: 0.62 },
          { az: 0, el: 0.3 },
          { az: 0.22, el: 0.62 },
          { az: 0.44, el: 0.28 }
        ]
      }
    ];
    const spec = patterns[index % patterns.length];
    this.activePatternName = spec.name;
    this.nextExpectedGateOrder = 0;
    this.patternAllInOrder = true;
    this.patternRespawnTimer = 0;
    this.patternIdleTimer = 0;
    const r = this.getGateRadius();
    const mirror = Math.floor(index / patterns.length) % 2 === 1 ? -1 : 1;
    const azScale = this.levelId === "pass" ? 0.92 : 1;
    this.gates = spec.nodes.map((node, orderIndex) => {
      const az = node.az * mirror * azScale;
      const el = node.el;
      const hue = ((spec.hueBase + orderIndex * spec.hueStep) % 360 + 360) % 360;
      const pos = this.computeGateWorldPos(az, el, r, orderIndex);
      this.gateIdCounter += 1;
      return {
        id: this.gateIdCounter,
        orderIndex,
        az,
        el,
        position: pos,
        radius: r,
        passed: false,
        clearedAt: -1,
        points: 160,
        hue,
        patternName: spec.name
      };
    });
  }
  computeGateWorldPos(az, el, radius, orderIndex) {
    const driftAz = az + Math.sin(this.simTime * 0.55 + orderIndex * 0.9) * 0.026;
    const driftEl = THREE2.MathUtils.clamp(
      el + Math.cos(this.simTime * 0.48 + orderIndex * 0.7) * 0.018,
      0.16,
      1.18
    );
    const dist = this.lineLengthM;
    const [x, rawY, z] = this.sphereToWorld(driftAz, driftEl, dist);
    const minY = getTerrainHeight(x, z) + radius + 1.1;
    return [x, Math.max(rawY, minY), z];
  }
  updateGates(dt) {
    const r = this.getGateRadius();
    if (this.patternRespawnTimer > 0) {
      this.patternRespawnTimer -= dt;
      if (this.patternRespawnTimer <= 0) {
        this.patternIndex += 1;
        this.spawnSkyPattern(this.patternIndex);
        this.callbacks.onToast?.(`New Sky Pattern: ${this.activePatternName}`, "info");
        return;
      }
    } else if (this.screen === "playing" && (this.kiteStatus === "flying" || this.kiteStatus === "stalled")) {
      this.patternIdleTimer += dt;
      if (this.patternIdleTimer > 42 && this.gates.every((g) => !g.passed)) {
        this.patternIndex += 1;
        this.spawnSkyPattern(this.patternIndex);
        return;
      }
    }
    for (const gate of this.gates) {
      gate.radius = r;
      if (!gate.passed) {
        gate.position = this.computeGateWorldPos(gate.az, gate.el, r, gate.orderIndex);
      }
    }
  }
  sphereToWorld(az, el, dist) {
    const cosEl = Math.cos(el);
    const x = this.hands.x + Math.sin(az) * cosEl * dist;
    const y = this.hands.y + Math.sin(el) * dist;
    const z = this.hands.z - Math.cos(az) * cosEl * dist;
    return [x, y, z];
  }
  applySettings(next) {
    this.settings = { ...next };
    if (this.screen !== "playing") {
      this.bridlePitchDeg = THREE2.MathUtils.clamp(next.bridlePresetDeg, 10, 44);
    }
  }
  setLineSet(weight, lengthId) {
    this.lineWeight = weight;
    this.lineLengthId = lengthId;
    this.lineLengthM = LINE_LENGTH_SPECS[lengthId].meters;
    this.updateGates(0);
  }
  setGameMode(mode, stageIndex) {
    this.gameMode = mode;
    if (stageIndex !== void 0) {
      this.progressiveStageIndex = THREE2.MathUtils.clamp(Math.floor(stageIndex), 0, PROGRESSIVE_STAGES.length - 1);
    }
    if (mode === "progressive") {
      const stage = PROGRESSIVE_STAGES[this.progressiveStageIndex];
      this.setLevel(stage.levelId);
      this.stageTimeRemainingSec = stage.timeLimitSec;
      this.stageFailHint = null;
      if (this.screen !== "playing") {
        this.progressiveStatus = "none";
      }
    } else {
      this.progressiveStatus = "none";
      this.stageFailHint = null;
    }
  }
  setLevel(levelId) {
    this.levelId = levelId;
    setActiveLevel(levelId);
    if (levelId === "beach") {
      resetBeachgoers();
    }
    if (this.screen === "playing") {
      this.resetKiteState(false);
      this.initGates();
    } else {
      this.pilotPos.set(...getPilotStart());
      this.syncHandsFromPilot();
      this.initGates();
    }
  }
  launchProgressive(stageIndex, weight, lengthId) {
    this.gameMode = "progressive";
    if (stageIndex !== void 0) {
      this.progressiveStageIndex = THREE2.MathUtils.clamp(Math.floor(stageIndex), 0, PROGRESSIVE_STAGES.length - 1);
    }
    const stage = PROGRESSIVE_STAGES[this.progressiveStageIndex];
    if (weight) this.lineWeight = weight;
    if (lengthId) this.lineLengthId = lengthId;
    this.levelId = stage.levelId;
    setActiveLevel(stage.levelId);
    if (stage.levelId === "beach") {
      resetBeachgoers();
    }
    this.lineLengthM = LINE_LENGTH_SPECS[this.lineLengthId].meters;
    this.stageTimeRemainingSec = stage.timeLimitSec;
    this.progressiveStatus = "active";
    this.stageFailHint = null;
    this.screen = "playing";
    this.resetKiteState(true);
  }
  launch(weight, lengthId, levelId) {
    if (this.gameMode === "progressive") {
      this.launchProgressive(this.progressiveStageIndex, weight, lengthId);
      return;
    }
    this.lineWeight = weight;
    if (lengthId) {
      this.lineLengthId = lengthId;
    }
    if (levelId) {
      this.levelId = levelId;
      setActiveLevel(levelId);
    }
    if (this.levelId === "beach") {
      resetBeachgoers();
    }
    this.lineLengthM = LINE_LENGTH_SPECS[this.lineLengthId].meters;
    this.progressiveStatus = "none";
    this.stageFailHint = null;
    this.screen = "playing";
    this.resetKiteState(true);
  }
  completeProgressiveStage() {
    if (this.gameMode !== "progressive" || this.progressiveStatus !== "active") return;
    const stage = PROGRESSIVE_STAGES[this.progressiveStageIndex];
    const isTourComplete = this.progressiveStageIndex >= PROGRESSIVE_STAGES.length - 1;
    if (isTourComplete) {
      this.progressiveTourCompleted = true;
      this.progressiveStatus = "tour_complete";
      this.statusReason = `All 3 stages conquered! Final score ${Math.floor(this.score)} pts with ${Math.ceil(this.stageTimeRemainingSec)}s to spare.`;
    } else {
      this.progressiveHighestUnlocked = Math.max(this.progressiveHighestUnlocked, this.progressiveStageIndex + 1);
      this.progressiveStatus = "stage_complete";
      this.statusReason = `${stage.name} cleared! Reached ${Math.floor(this.score)} / ${stage.targetScore} pts with ${Math.ceil(this.stageTimeRemainingSec)}s left.`;
    }
    this.stageFailHint = null;
    this.screen = "gameover";
    this.callbacks.onStageComplete?.(stage.stageNumber, isTourComplete);
  }
  failProgressiveStage(reason) {
    if (this.gameMode !== "progressive" || this.progressiveStatus !== "active") return;
    const stage = PROGRESSIVE_STAGES[this.progressiveStageIndex];
    const advice = evaluateLineWindMatch(stage.windMinMph, stage.windMaxMph, this.lineWeight);
    let hint = null;
    if (advice.status === "heavy_drag" || advice.status === "snap_risk") {
      hint = advice.message;
    } else if (advice.status === "workable") {
      hint = `Tip: ${LINE_SPECS[stage.recommendedLine].name} is the ideal match for ${stage.name}'s ${stage.windLabel} wind.`;
    } else if (this.stageTimeRemainingSec <= 0) {
      hint = `Tip: Chain Sky Pattern rings & quick tricks (Axels, Fades, Figure-8s) to build your combo multiplier faster!`;
    }
    this.progressiveStatus = "stage_failed";
    this.stageFailHint = hint;
    this.statusReason = reason;
    this.screen = "gameover";
    this.callbacks.onStageFailed?.(reason, hint);
  }
  resetKiteState(fullResetScore) {
    this.pilotPos.set(...getPilotStart());
    this.pilotVel.set(0, 0, 0);
    this.pilotMotionLabel = "Planted";
    this.syncHandsFromPilot();
    this.kiteStatus = "flying";
    this.crashAttitude = "none";
    this.statusReason = "Soaring cleanly";
    this.lineLengthM = LINE_LENGTH_SPECS[this.lineLengthId].meters;
    this.actualDistM = this.lineLengthM;
    this.bridlePitchDeg = THREE2.MathUtils.clamp(this.settings.bridlePresetDeg, 10, 44);
    this.aoaDeg = this.bridlePitchDeg;
    this.headingPsi = 0;
    this.airspeed = 9.5;
    this.sinkRateMs = 0;
    this.slackAmount = 0;
    this.pitchTipRad = 0;
    this.flatSpinRad = 0;
    this.flatSpinVel = 0;
    this.pitchTipVel = 0;
    this.smoothedSteer = 0;
    this.cumulativeTwistRad = 0;
    this.lineTwistTurns = 0;
    this.wrapCount = 0;
    this.wrapWarnShown = 0;
    this.clearLineSnags();
    this.lineSnagWarnCooldown = 0;
    this.lineWearWarnShown = 0;
    this.leftTear = 0;
    this.rightTear = 0;
    this.sparHealth = 1;
    this.leftLineHealth = 1;
    this.rightLineHealth = 1;
    this.effectiveMaxTensionN = LINE_SPECS[this.lineWeight].maxTensionN;
    this.overTensionTimer = 0;
    this.highStressTearTimer = 0;
    this.birdCooldown = 1.5;
    this.impactCooldown = 0;
    this.relaunchGraceTimer = 0.4;
    this.loopAccum = 0;
    this.droneActive = false;
    this.droneProgress = 0;
    this.rescueSnipFired = false;
    this.prevTunnelName = null;
    this.tunnelBoostSmooth = 0;
    this.tunnelTurbulenceSmooth = 0;
    this.smoothedRightShare = 0.5;
    this.lastValidRightAxis.set(1, 0, 0);
    this.landingReady = false;
    this.landedTime = 0;
    this.landedFlat = false;
    this.relaunchHoldTimer = 0;
    this.resetTrickTrackers();
    const pos = this.sphereToWorld(0, 0.3, this.lineLengthM);
    this.kitePos.set(pos[0], pos[1], pos[2]);
    this.prevKitePos.copy(this.kitePos);
    this.kiteVelocity.set(0, 3, 0);
    if (fullResetScore) {
      this.score = 0;
      this.flightTimeSec = 0;
      this.loopsCount = 0;
      this.gatesCleared = 0;
      this.goldenBirdsHit = 0;
      this.tricksCount = 0;
      this.landingsCount = 0;
      this.crashesCount = 0;
      this.comboCount = 0;
      this.bestCombo = 0;
      this.comboMultiplier = 1;
      this.bestComboMultiplier = 1;
      this.comboTimer = 0;
      this.recentTrick = null;
      this.skimCooldowns.clear();
      this.initGoldenBirds();
      this.initGates();
    }
    this.updateKiteQuaternion(0);
  }
  clearLineSnags() {
    this.leftSnag = createEmptySnagState(this.lineLengthM);
    this.rightSnag = createEmptySnagState(this.lineLengthM);
    this.lineSnagged = false;
    this.hasPrevLinePts = false;
  }
  getHandleAnchorWorld(side, out = new THREE2.Vector3()) {
    const dx = this.kitePos.x - this.hands.x;
    const dz = this.kitePos.z - this.hands.z;
    const horizLen = Math.hypot(dx, dz);
    let rx = 1;
    let rz = 0;
    if (horizLen > 1e-4) {
      rx = -dz / horizLen;
      rz = dx / horizLen;
    }
    const sign = side === "left" ? -0.32 : 0.32;
    return out.set(this.hands.x + rx * sign, this.hands.y, this.hands.z + rz * sign);
  }
  getBridleAnchorWorld(side, out = new THREE2.Vector3()) {
    const kScale = 1.15;
    out.set(side === "left" ? -0.32 * kScale : 0.32 * kScale, 0.06 * kScale, 0.28 * kScale);
    return out.applyQuaternion(this.kiteQuat).add(this.kitePos);
  }
  /**
   * Computes a clean ground-launch point along the open downwind center corridor
   * at exact Euclidean distance `lineLengthM` from the pilot's hands (no spooling).
   */
  findCleanGroundLaunchPoint(centerX) {
    const targetDist = this.lineLengthM;
    let lo = this.hands.z - targetDist - 2;
    let hi = this.hands.z - 3;
    if (this.levelId === "beach") {
      lo = Math.max(lo, -6.5);
    }
    for (let i = 0; i < 16; i++) {
      const mid = 0.5 * (lo + hi);
      const gy = Math.max(getTerrainHeight(centerX, mid), this.levelId === "beach" ? BEACH_WATER_Y + 0.12 : -999) + 0.52;
      const d = Math.hypot(centerX - this.hands.x, gy - this.hands.y, mid - this.hands.z);
      if (d > targetDist) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    const launchZ = 0.5 * (lo + hi);
    const groundY = Math.max(getTerrainHeight(centerX, launchZ), this.levelId === "beach" ? BEACH_WATER_Y + 0.12 : -999);
    return new THREE2.Vector3(centerX, groundY + 0.52, launchZ);
  }
  /**
   * Resets pilot & kite to a clean, upright launch position in the open pass
   * with fixed line length taut, 0 wraps, untangled lines, and fresh 100% gear.
   */
  resetToCleanLaunch() {
    if (this.gameMode === "progressive") {
      this.launchProgressive(this.progressiveStageIndex, this.lineWeight, this.lineLengthId);
      return;
    }
    if (this.screen === "title") {
      this.launch(this.lineWeight, this.lineLengthId, this.levelId);
      return;
    }
    if (this.screen === "gameover") {
      this.screen = "playing";
    }
    this.pilotPos.set(...getPilotStart());
    this.pilotVel.set(0, 0, 0);
    this.pilotMotionLabel = "Planted";
    this.syncHandsFromPilot();
    this.lineLengthM = LINE_LENGTH_SPECS[this.lineLengthId].meters;
    const launchPt = this.findCleanGroundLaunchPoint(0);
    this.kitePos.copy(launchPt);
    this.kiteVelocity.set(0, 0, 0);
    this.actualDistM = this.kitePos.distanceTo(this.hands);
    this.kiteStatus = "landed";
    this.crashAttitude = "none";
    this.headingPsi = 0;
    this.pitchTipRad = -0.1;
    this.flatSpinRad = 0;
    this.flatSpinVel = 0;
    this.pitchTipVel = 0;
    this.smoothedSteer = 0;
    this.airspeed = 0;
    this.sinkRateMs = 0;
    this.slackAmount = 0.04;
    this.bridlePitchDeg = THREE2.MathUtils.clamp(this.settings.bridlePresetDeg, 10, 44);
    this.aoaDeg = this.bridlePitchDeg;
    this.cumulativeTwistRad = 0;
    this.lineTwistTurns = 0;
    this.wrapCount = 0;
    this.wrapWarnShown = 0;
    this.clearLineSnags();
    this.lineWearWarnShown = 0;
    this.droneActive = false;
    this.droneProgress = 0;
    this.rescueSnipFired = false;
    this.overTensionTimer = 0;
    this.highStressTearTimer = 0;
    this.impactCooldown = 0.5;
    this.relaunchGraceTimer = 0;
    this.landingReady = false;
    this.landedFlat = false;
    this.landedTime = 0.4;
    this.relaunchHoldTimer = 0;
    this.leftTear = 0;
    this.rightTear = 0;
    this.sparHealth = 1;
    this.leftLineHealth = 1;
    this.rightLineHealth = 1;
    this.effectiveMaxTensionN = LINE_SPECS[this.lineWeight].maxTensionN;
    this.tensionN = 4.5;
    this.leftTensionN = 2.25;
    this.rightTensionN = 2.25;
    this.tensionRatio = this.tensionN / this.effectiveMaxTensionN;
    this.windAlignment = 0.96;
    this.windowAngleDeg = 16;
    this.windZone = "Power Zone";
    this.resetTrickTrackers();
    const backKey = this.settings.controlScheme === "symmetric" ? "[X / . / \u2193]" : this.settings.controlScheme === "mouse" ? "[S / \u2193] or [Wheel \u2191 / Left-Click]" : "[S]";
    this.statusReason = `Clean Launch Ready \u2014 Walk Back ${backKey} (Gain Ground), [Space], or [Enter] to launch`;
    this.updateKiteQuaternion(0);
  }
  triggerQuickLaunch() {
    if (this.screen !== "playing") return;
    if (this.kiteStatus === "landed") {
      this.executeGroundRelaunch();
    } else if (this.kiteStatus === "crashed" || this.kiteStatus === "tangled") {
      this.resetToCleanLaunch();
    }
  }
  resetTrickTrackers() {
    this.axelState = "none";
    this.axelProgressRad = 0;
    this.axelRecoverTimer = 0;
    this.turtleState = "none";
    this.turtleRecoverTimer = 0;
    this.turtleAge = 0;
    this.fadeAge = 0;
    this.prevSteerActive = false;
    this.lazySusanActive = false;
    this.lazySusanProgressRad = 0;
    this.popBufferTimer = 0;
    this.turtleAssistTimer = 0;
    this.fadeAssistTimer = 0;
    this.prevPopSlack = false;
    this.recentHighAirspeed = 0;
    this.recentHighAirspeedTimer = 0;
    this.snapStallCooldown = 0;
    this.snapStallHoldTimer = 0;
    this.axelSpinAccum = 0;
    this.halfAxelAwarded = false;
    this.axelAwarded = false;
    this.axelCooldown = 0;
    this.turtleHoldTimer = 0;
    this.turtleAwarded = false;
    this.turtleCooldown = 0;
    this.lazySusanSpinAccum = 0;
    this.lazySusanAwarded = false;
    this.lazySusanCooldown = 0;
    this.fadeHoldTimer = 0;
    this.fadeAwarded = false;
    this.fadeCooldown = 0;
    this.edgeStallTimer = 0;
    this.edgeStallCooldown = 0;
    this.groundPassTimer = 0;
    this.groundPassCooldown = 0;
    this.powerDiveTimer = 0;
    this.powerDiveCooldown = 0;
    this.fig8Dir = 0;
    this.fig8Timer = 0;
    this.fig8CenterCrossed = false;
    this.fig8TurnAccum = 0;
    this.fig8Cooldown = 0;
    this.skimTimer = 0;
  }
  startAxel(dir) {
    if (this.kiteStatus !== "flying" && this.kiteStatus !== "stalled") return;
    if (this.axelState === "spinning") return;
    this.axelState = "spinning";
    this.axelDir = dir;
    this.axelProgressRad = 0;
    this.axelRecoverTimer = 0;
    this.turtleState = "none";
    this.turtleRecoverTimer = 0;
    this.turtleAge = 0;
    this.lazySusanActive = false;
    this.turtleAssistTimer = 0;
    this.fadeAssistTimer = 0;
    this.fadeAge = 0;
    this.snapStallHoldTimer = 0;
    this.slackAmount = Math.max(this.slackAmount, 0.62);
    this.airspeed = Math.min(this.airspeed, 3.2);
    this.pitchTipRad = THREE2.MathUtils.lerp(this.pitchTipRad, Math.PI * 0.42, 0.55);
    this.pitchTipVel = 0;
    this.flatSpinRad = 0;
    this.flatSpinVel = dir * 6.2;
    this.axelSpinAccum = 0;
    this.axelAwarded = false;
    this.halfAxelAwarded = false;
  }
  startTurtle() {
    if (this.kiteStatus !== "flying" && this.kiteStatus !== "stalled") return;
    if (this.turtleState === "active") {
      if (this.turtleAge > 0.25) {
        this.recoverFromTurtle();
      }
      return;
    }
    this.axelState = "none";
    this.axelRecoverTimer = 0;
    this.lazySusanActive = false;
    this.lazySusanProgressRad = 0;
    this.fadeAssistTimer = 0;
    this.fadeAge = 0;
    this.turtleState = "active";
    this.turtleAge = 0;
    this.turtleRecoverTimer = 0;
    this.turtleAssistTimer = 4.2;
    this.flatSpinVel = 0;
    this.slackAmount = Math.max(this.slackAmount, 0.5);
    this.pitchTipVel = THREE2.MathUtils.lerp(this.pitchTipVel, -3.5, 0.6);
  }
  recoverFromTurtle() {
    if (this.turtleState === "none" && !this.lazySusanActive && this.fadeAssistTimer <= 0 && this.pitchTipRad > -0.45) {
      return;
    }
    this.turtleState = "recovering";
    this.turtleRecoverTimer = 0.44;
    this.turtleAssistTimer = 0;
    this.turtleAge = 0;
    this.lazySusanActive = false;
    this.lazySusanProgressRad = 0;
    this.fadeAssistTimer = 0;
    this.fadeAge = 0;
    this.flatSpinVel = 0;
    this.flatSpinRad = 0;
    this.slackAmount = Math.min(this.slackAmount, 0.08);
    this.airspeed = Math.max(this.airspeed, 8.4);
    this.relaunchGraceTimer = Math.max(this.relaunchGraceTimer, 0.3);
    if (Math.abs(this.headingPsi) > 1.35) {
      this.headingPsi = Math.sign(this.headingPsi) * 0.65;
    }
  }
  triggerAxelTest(dir = 1) {
    this.startAxel(dir);
  }
  triggerTurtleTest() {
    this.startTurtle();
  }
  spawnGoldenBirdTest() {
    this.spawnGoldenBird(true);
  }
  inflictLineWearTest(amount) {
    this.inflictLineWear("both", amount, "Line nicked in test!");
  }
  setWrapsTest(turns) {
    this.cumulativeTwistRad = turns * Math.PI * 2;
    this.syncWrapCounters();
  }
  setTangleTest() {
    const trees = getActiveTrees();
    const tree = trees[2] ?? trees[0];
    this.kiteStatus = "tangled";
    this.statusReason = tree ? "Tangled in pine branches! Press [T] for Rescue Drone" : "Tangled in palm fronds! Press [T] for Rescue Drone";
    if (tree) {
      this.kitePos.set(tree.canopyCenter[0], tree.canopyCenter[1], tree.canopyCenter[2]);
    } else if (PALM_SPECS[0]) {
      this.kitePos.set(...PALM_SPECS[0].crownCenter);
    }
    this.actualDistM = this.kitePos.distanceTo(this.hands);
    this.rescueTargetPos.copy(this.kitePos);
    this.tensionN = 4;
    this.tensionRatio = 4 / Math.max(12, this.effectiveMaxTensionN);
  }
  triggerSnapTest() {
    this.snapLine("Line snapped in mountain gust test!");
  }
  deployRescueDrone() {
    if (this.droneActive) return;
    if (this.screen === "title") return;
    const recoverable = this.kiteStatus === "tangled" || this.kiteStatus === "snapped" || this.kiteStatus === "crashed" || this.lineSnagged;
    if (!recoverable) return;
    const wasSnapped = this.kiteStatus === "snapped";
    const snagPivot = this.leftSnag.active ? this.leftSnag.pivot : this.rightSnag.active ? this.rightSnag.pivot : null;
    this.screen = "playing";
    this.kiteStatus = "rescuing";
    this.statusReason = wasSnapped ? "Rescue drone retrieving kite & re-rigging lines..." : snagPivot ? "Rescue drone flying to untangle snagged line..." : "Rescue drone en route to untangle...";
    this.droneActive = true;
    this.droneProgress = 0;
    this.rescueSnipFired = false;
    const targetRef = snagPivot ?? this.kitePos;
    this.rescueTargetPos.set(
      THREE2.MathUtils.clamp(targetRef.x, -22, 22),
      Math.max(getTerrainHeight(targetRef.x, targetRef.z) + 1.4, Math.min(34, targetRef.y)),
      THREE2.MathUtils.clamp(targetRef.z, -24, this.hands.z - 2.5)
    );
    this.dronePos.set(this.hands.x + 1.2, this.hands.y + 0.6, this.hands.z - 1.2);
  }
  applyDeadzone(val) {
    const dz = this.settings.deadzone;
    if (Math.abs(val) <= dz) return 0;
    return Math.sign(val) * ((Math.abs(val) - dz) / Math.max(0.01, 1 - dz));
  }
  syncWrapCounters() {
    this.lineTwistTurns = this.cumulativeTwistRad / (Math.PI * 2);
    const absT = Math.abs(this.lineTwistTurns);
    this.wrapCount = absT < 0.72 ? 0 : Math.sign(this.lineTwistTurns) * Math.floor(absT + 0.28);
  }
  awardTrick(name, basePoints, discipline) {
    if (this.comboTimer > 0) {
      this.comboCount += 1;
    } else {
      this.comboCount = 1;
    }
    this.comboTimer = 5.2;
    this.comboMultiplier = Math.min(2.5, 1 + (this.comboCount - 1) * 0.25);
    if (this.comboCount > this.bestCombo) this.bestCombo = this.comboCount;
    if (this.comboMultiplier > this.bestComboMultiplier) this.bestComboMultiplier = this.comboMultiplier;
    const totalPoints = Math.round(basePoints * this.comboMultiplier);
    this.score += totalPoints;
    this.tricksCount += 1;
    this.trickSeqId += 1;
    const event = {
      id: this.trickSeqId,
      name,
      discipline,
      basePoints,
      comboMultiplier: this.comboMultiplier,
      totalPoints
    };
    this.recentTrick = event;
    this.callbacks.onTrick?.(event);
    const comboStr = this.comboMultiplier > 1 ? ` (${this.comboMultiplier.toFixed(1)}x)` : "";
    this.callbacks.onToast?.(`[${discipline}] ${name}! +${totalPoints}${comboStr}`, "info");
  }
  updatePilotMovement(dt) {
    const moveSign = this.settings.invertPitch ? -1 : 1;
    const rawFwd = this.applyDeadzone(this.input.moveForward) * moveSign;
    const rawStrafe = this.applyDeadzone(this.input.moveStrafe);
    const isBackBurst = Boolean(this.input.backSprintBurst) && rawFwd < -0.1;
    const maxSpeed = isBackBurst ? 7.4 : this.input.sprint ? 6 : 3.2;
    let targetVx = rawStrafe * maxSpeed;
    let targetVz = -rawFwd * maxSpeed;
    const mag = Math.hypot(targetVx, targetVz);
    if (mag > maxSpeed) {
      targetVx = targetVx / mag * maxSpeed;
      targetVz = targetVz / mag * maxSpeed;
    }
    const accelRate = isBackBurst ? 18 : mag > 0.05 ? 12.5 : 14;
    this.pilotVel.x = THREE2.MathUtils.lerp(this.pilotVel.x, targetVx, Math.min(1, dt * accelRate));
    this.pilotVel.z = THREE2.MathUtils.lerp(this.pilotVel.z, targetVz, Math.min(1, dt * accelRate));
    this.pilotPos.x += this.pilotVel.x * dt;
    this.pilotPos.z += this.pilotVel.z * dt;
    resolvePilotCollision(this.pilotPos, this.pilotVel, 0.65);
    this.syncHandsFromPilot();
    if (isBackBurst && this.pilotVel.z > 1.2) {
      this.pilotMotionLabel = "Power Sprint";
    } else if (this.pilotVel.z > 0.35) {
      this.pilotMotionLabel = "Gain Ground";
    } else if (this.pilotVel.z < -0.35) {
      this.pilotMotionLabel = "Give Ground";
    } else if (Math.abs(this.pilotVel.x) > 0.35) {
      this.pilotMotionLabel = "Sidestep";
    } else {
      this.pilotMotionLabel = "Planted";
    }
  }
  step(dt) {
    const clampedDt = Math.min(0.05, Math.max(1e-4, dt));
    this.simTime += clampedDt;
    this.updateWindField(this.simTime);
    this.updateBirds(clampedDt);
    this.updateGoldenBirds(clampedDt);
    updateBeachgoers(clampedDt);
    if (this.screen === "title") {
      this.stepIdleDemo(clampedDt);
      this.updateGates(clampedDt);
      this.prevKitePos.copy(this.kitePos);
      return;
    }
    if (this.screen !== "playing") {
      if (this.kiteStatus === "snapped") {
        this.kitePos.addScaledVector(this.windVector, clampedDt * 0.65);
        const gy = getTerrainHeight(this.kitePos.x, this.kitePos.z) + 0.35;
        this.kitePos.y = Math.max(gy, this.kitePos.y - 1.8 * clampedDt);
        this.headingPsi += 1.6 * clampedDt;
        this.updateKiteQuaternion(clampedDt);
        if (this.input.deployDrone) {
          this.deployRescueDrone();
        }
      }
      this.updateGates(clampedDt);
      this.prevKitePos.copy(this.kitePos);
      return;
    }
    this.prevKitePos.copy(this.kitePos);
    this.updatePilotMovement(clampedDt);
    this.updateGates(clampedDt);
    if (this.birdCooldown > 0) this.birdCooldown -= clampedDt;
    if (this.impactCooldown > 0) this.impactCooldown -= clampedDt;
    if (this.snapStallCooldown > 0) this.snapStallCooldown -= clampedDt;
    if (this.axelCooldown > 0) this.axelCooldown -= clampedDt;
    if (this.lazySusanCooldown > 0) this.lazySusanCooldown -= clampedDt;
    if (this.turtleCooldown > 0) this.turtleCooldown -= clampedDt;
    if (this.fadeCooldown > 0) this.fadeCooldown -= clampedDt;
    if (this.fig8Cooldown > 0) this.fig8Cooldown -= clampedDt;
    if (this.edgeStallCooldown > 0) this.edgeStallCooldown -= clampedDt;
    if (this.groundPassCooldown > 0) this.groundPassCooldown -= clampedDt;
    if (this.powerDiveCooldown > 0) this.powerDiveCooldown -= clampedDt;
    if (this.lineSnagWarnCooldown > 0) this.lineSnagWarnCooldown -= clampedDt;
    if (this.relaunchGraceTimer > 0) this.relaunchGraceTimer = Math.max(0, this.relaunchGraceTimer - clampedDt);
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - clampedDt);
      if (this.comboTimer === 0) {
        this.comboCount = 0;
        this.comboMultiplier = 1;
      }
    }
    for (const [k, v] of this.skimCooldowns.entries()) {
      if (v - clampedDt <= 0) this.skimCooldowns.delete(k);
      else this.skimCooldowns.set(k, v - clampedDt);
    }
    if (this.droneActive) {
      this.stepRescueDrone(clampedDt);
    }
    if (this.kiteStatus === "tangled" || this.kiteStatus === "rescuing") {
      this.tensionN = 4 + Math.sin(this.simTime * 5) * 1.2;
      this.leftTensionN = this.tensionN * 0.5;
      this.rightTensionN = this.tensionN * 0.5;
      this.tensionRatio = this.tensionN / Math.max(12, this.effectiveMaxTensionN);
      this.sinkRateMs = 0;
      this.actualDistM = this.kitePos.distanceTo(this.hands);
      this.apparentWindSpeed = Math.max(0, new THREE2.Vector3().subVectors(this.windVector, this.pilotVel).length());
      if (this.input.deployDrone && this.kiteStatus === "tangled") {
        this.deployRescueDrone();
      }
      this.updateKiteQuaternion(clampedDt);
      return;
    }
    if (this.kiteStatus === "crashed") {
      if (this.input.deployDrone) {
        this.deployRescueDrone();
        return;
      }
      this.stepCrashedState(clampedDt);
      return;
    }
    if (this.kiteStatus === "landed") {
      this.stepLandedState(clampedDt);
      return;
    }
    this.flightTimeSec += clampedDt;
    const spec = LINE_SPECS[this.lineWeight];
    const effectiveAnchor = this.getEffectiveTetherAnchor();
    const effectiveRadius = this.getEffectiveTetherRadius();
    const rVec = new THREE2.Vector3().subVectors(this.kitePos, effectiveAnchor);
    const dist = Math.max(0.5, rVec.length());
    this.actualDistM = this.kitePos.distanceTo(this.hands);
    const rHat = rVec.clone().divideScalar(dist);
    const worldUp = new THREE2.Vector3(0, 1, 0);
    let eRight = new THREE2.Vector3().crossVectors(rHat, worldUp);
    if (eRight.lengthSq() < 25e-4) {
      eRight.copy(this.lastValidRightAxis);
    } else {
      eRight.normalize();
      this.lastValidRightAxis.copy(eRight);
    }
    const eUp = new THREE2.Vector3().crossVectors(eRight, rHat).normalize();
    const pilotToKiteHat = new THREE2.Vector3().subVectors(this.kitePos, this.hands).normalize();
    const pilotRadialVel = this.pilotVel.dot(pilotToKiteHat);
    const giveGroundSpeed = Math.max(0, pilotRadialVel);
    const gainGroundSpeed = Math.max(0, -pilotRadialVel);
    const localWind = this.windVector.clone();
    let activeTunnel = null;
    let targetTunnelBoost = 0;
    let targetTunnelTurb = 0;
    if (this.levelId === "pass") {
      const tunnelScale = this.gameMode === "progressive" ? 0.92 : 0.78;
      for (const tunnel of GUST_TUNNELS) {
        const dx = this.kitePos.x - tunnel.center[0];
        const dy = this.kitePos.y - tunnel.center[1];
        const dz = this.kitePos.z - tunnel.center[2];
        const radialSq = dx * dx + dy * dy;
        if (radialSq < tunnel.radius * tunnel.radius && Math.abs(dz) < tunnel.length * 0.5) {
          const falloff = 1 - Math.sqrt(radialSq) / tunnel.radius;
          targetTunnelBoost = tunnel.speedBoost * tunnelScale * (0.45 + 0.55 * falloff);
          targetTunnelTurb = tunnel.turbulence * (0.45 + 0.55 * falloff);
          activeTunnel = tunnel.name;
          break;
        }
      }
    }
    const tunnelAlpha = 1 - Math.exp(-7.5 * clampedDt);
    this.tunnelBoostSmooth = THREE2.MathUtils.lerp(this.tunnelBoostSmooth, targetTunnelBoost, tunnelAlpha);
    this.tunnelTurbulenceSmooth = THREE2.MathUtils.lerp(this.tunnelTurbulenceSmooth, targetTunnelTurb, tunnelAlpha);
    if (this.tunnelBoostSmooth > 0.01) {
      localWind.z -= this.tunnelBoostSmooth;
      localWind.y += this.tunnelBoostSmooth * 0.14;
    }
    const tunnelTurbulence = this.tunnelTurbulenceSmooth;
    this.inGustTunnelName = activeTunnel;
    if (activeTunnel && activeTunnel !== this.prevTunnelName) {
      this.callbacks.onToast?.(`Gust Tunnel: ${activeTunnel}`, "info");
    }
    this.prevTunnelName = activeTunnel;
    const relWind = new THREE2.Vector3().subVectors(localWind, this.pilotVel);
    const trueWindHoriz = new THREE2.Vector3(localWind.x, 0, localWind.z);
    const trueWindHorizSpeed = Math.max(0.01, trueWindHoriz.length());
    const trueWindAxis = trueWindHoriz.clone().divideScalar(trueWindHorizSpeed);
    const relDownwindSpeed = relWind.dot(trueWindAxis);
    const relHoriz = new THREE2.Vector3(relWind.x, 0, relWind.z);
    const relHorizSpeed = relHoriz.length();
    const rawApparentWindMag = relDownwindSpeed <= 0 ? 0 : Math.min(relHorizSpeed, relDownwindSpeed + Math.max(0, relHorizSpeed - relDownwindSpeed) * 0.4);
    const windSmoothAlpha = 1 - Math.exp(-11 * clampedDt);
    const apparentWindMag = THREE2.MathUtils.lerp(this.apparentWindSpeed, rawApparentWindMag, windSmoothAlpha);
    this.apparentWindSpeed = apparentWindMag;
    const windowAxis = relDownwindSpeed > 0.35 && relHorizSpeed > 0.35 ? relHoriz.clone().divideScalar(relHorizSpeed) : trueWindAxis;
    const windAlignment = THREE2.MathUtils.clamp(rHat.dot(windowAxis), 0, 1);
    this.windAlignment = windAlignment;
    this.windowAngleDeg = THREE2.MathUtils.radToDeg(Math.acos(windAlignment));
    const elevDeg = THREE2.MathUtils.radToDeg(Math.asin(THREE2.MathUtils.clamp(rHat.y, -1, 1)));
    if (elevDeg >= 75) {
      this.windZone = "Zenith";
    } else if (this.windowAngleDeg >= 78) {
      this.windZone = "Window Edge";
    } else if (this.windowAngleDeg <= 46 && elevDeg < 52) {
      this.windZone = "Power Zone";
    } else {
      this.windZone = "Mid Window";
    }
    const pitchDelta = this.applyDeadzone(this.input.bridlePitchDelta);
    if (Math.abs(pitchDelta) > 0.01) {
      this.bridlePitchDeg = THREE2.MathUtils.clamp(this.bridlePitchDeg + pitchDelta * 18 * clampedDt, 10, 44);
    }
    const rawSteer = (this.settings.controlScheme === "mouse" ? this.input.steer : this.applyDeadzone(this.input.steer)) * this.settings.steerSensitivity;
    const pullFlare = this.input.pullFlare;
    const popEdge = this.input.popSlack && !this.prevPopSlack;
    this.prevPopSlack = this.input.popSlack;
    if (popEdge) {
      this.popBufferTimer = 0.38;
    } else if (this.popBufferTimer > 0) {
      this.popBufferTimer = Math.max(0, this.popBufferTimer - clampedDt);
    }
    const absWraps = Math.abs(this.lineTwistTurns);
    const hasDeepSnag = this.leftSnag.active && this.leftSnag.severity === "deep" || this.rightSnag.active && this.rightSnag.severity === "deep";
    const snagFriction = hasDeepSnag ? 1.95 : this.lineSnagged ? 1.35 : 1;
    const sparFactor = 0.65 + 0.35 * this.sparHealth;
    const lightWindNorm = THREE2.MathUtils.clamp((5.4 - apparentWindMag) / 3.4, 0, 1);
    const targetWeightSag = this.lineWeight === "heavy" ? lightWindNorm * 0.62 + 0.08 : this.lineWeight === "medium" ? lightWindNorm * 0.22 + 0.02 : lightWindNorm * 0.05;
    this.lineWeightSag = THREE2.MathUtils.lerp(this.lineWeightSag, targetWeightSag, 1 - Math.exp(-5 * clampedDt));
    const lineWeightAgility = this.lineWeight === "light" ? 1.08 : this.lineWeight === "medium" ? 1 - this.lineWeightSag * 0.22 : 0.9 - this.lineWeightSag * 0.44;
    const wrapFriction = (1 + absWraps * 0.24 + Math.pow(Math.max(0, absWraps - 3), 1.65) * 0.2) * snagFriction;
    const steerSlewRate = Math.max(2, 13.5 * sparFactor * lineWeightAgility / wrapFriction);
    const clampedSteerTarget = THREE2.MathUtils.clamp(rawSteer, -1.5, 1.5);
    this.smoothedSteer = THREE2.MathUtils.lerp(
      this.smoothedSteer,
      clampedSteerTarget,
      1 - Math.exp(-steerSlewRate * clampedDt)
    );
    const quickTrick = this.input.quickTrick;
    if (quickTrick === "axel-left") {
      this.startAxel(-1);
    } else if (quickTrick === "axel-right") {
      this.startAxel(1);
    } else if (quickTrick === "turtle") {
      this.startTurtle();
    } else if (quickTrick === "fade") {
      if (this.fadeAssistTimer > 0 && this.fadeAge > 0.25) {
        this.recoverFromTurtle();
      } else {
        this.axelState = "none";
        this.lazySusanActive = false;
        this.turtleState = "none";
        this.turtleAssistTimer = 0;
        this.turtleAge = 0;
        this.fadeAssistTimer = 3.4;
        this.fadeAge = 0;
        this.flatSpinVel = 0;
        this.slackAmount = Math.max(this.slackAmount, 0.55);
        this.pitchTipVel = -4.8;
      }
    } else if (quickTrick === "lazy-susan") {
      if (!this.lazySusanActive) {
        this.axelState = "none";
        this.turtleState = "active";
        this.turtleAssistTimer = 1.4;
        this.fadeAssistTimer = 0;
        this.lazySusanActive = true;
        this.lazySusanAwarded = false;
        this.lazySusanDir = this.smoothedSteer < -0.1 ? -1 : 1;
        this.lazySusanProgressRad = 0;
        this.slackAmount = Math.max(this.slackAmount, 0.5);
      }
    }
    const tearBias = (this.rightTear - this.leftTear) * 1.35;
    const wrapBias = absWraps > 3.5 ? Math.sign(this.lineTwistTurns) * (absWraps - 3.5) * 0.22 : 0;
    let snagYawBias = 0;
    if (this.leftSnag.active && !this.rightSnag.active) {
      snagYawBias = this.leftSnag.severity === "deep" ? -1.45 : -0.95;
    } else if (this.rightSnag.active && !this.leftSnag.active) {
      snagYawBias = this.rightSnag.severity === "deep" ? 1.45 : 0.95;
    }
    const lengthAgility = THREE2.MathUtils.clamp(25 / Math.max(4, effectiveRadius), 0.78, 1.55);
    const turnResponsiveness = (0.82 + Math.min(1.4, this.airspeed / 9.5)) * lengthAgility * sparFactor * lineWeightAgility * (pullFlare ? 1.15 : 1) / wrapFriction;
    let dPsi = 0;
    let dFlatSpin = 0;
    const inTurtle = this.turtleState === "active";
    const steerActive = Math.abs(rawSteer) > 0.22 || Math.abs(this.smoothedSteer) > 0.25;
    const steerEdge = Math.abs(rawSteer) > 0.26 && !this.prevSteerActive;
    this.prevSteerActive = Math.abs(rawSteer) > 0.22;
    const steerDir = (Math.abs(rawSteer) > 0.15 ? rawSteer : this.smoothedSteer) >= 0 ? 1 : -1;
    const moveSign = this.settings.invertPitch ? -1 : 1;
    const rawFwdInput = this.applyDeadzone(this.input.moveForward) * moveSign;
    const pullingBack = gainGroundSpeed > 0.25 || rawFwdInput < -0.25;
    const wantsRecover = pullFlare || pullingBack || popEdge;
    let recoveredThisFrame = false;
    if (this.lazySusanActive && wantsRecover && this.lazySusanProgressRad > 0.45) {
      this.recoverFromTurtle();
      recoveredThisFrame = true;
    } else if (inTurtle && this.turtleAge > 0.18 && wantsRecover) {
      this.recoverFromTurtle();
      recoveredThisFrame = true;
    } else if (this.fadeAssistTimer > 0 && this.fadeAge > 0.25 && wantsRecover) {
      this.recoverFromTurtle();
      recoveredThisFrame = true;
    }
    const wantsAxel = !recoveredThisFrame && this.axelState === "none" && this.turtleState === "none" && !this.lazySusanActive && steerActive && (this.input.popSlack || this.popBufferTimer > 0);
    const wantsTurtle = !recoveredThisFrame && this.axelState === "none" && this.turtleState === "none" && !this.lazySusanActive && this.fadeAssistTimer <= 0 && popEdge && !steerActive;
    const wantsLazySusan = !recoveredThisFrame && inTurtle && this.turtleAge > 0.22 && !this.lazySusanActive && this.axelState === "none" && this.settings.controlScheme !== "mouse" && steerEdge;
    if (wantsAxel) {
      this.startAxel(steerDir);
      this.popBufferTimer = 0;
    } else if (wantsTurtle) {
      this.startTurtle();
    } else if (wantsLazySusan) {
      this.lazySusanActive = true;
      this.lazySusanAwarded = false;
      this.lazySusanDir = steerDir;
      this.lazySusanProgressRad = 0;
      this.turtleAssistTimer = Math.max(this.turtleAssistTimer, 1.3);
    }
    if (this.turtleState === "active" && !this.lazySusanActive) {
      this.turtleAge += clampedDt;
      if (giveGroundSpeed > 0.45 && this.turtleAge < 4.2) {
        this.turtleAssistTimer = Math.max(this.turtleAssistTimer, 0.45);
      } else if (this.turtleAssistTimer > 0) {
        this.turtleAssistTimer = Math.max(0, this.turtleAssistTimer - clampedDt);
      }
      if (this.turtleAssistTimer <= 0) {
        this.recoverFromTurtle();
      }
    }
    if (this.fadeAssistTimer > 0) {
      this.fadeAge += clampedDt;
      this.fadeAssistTimer = Math.max(0, this.fadeAssistTimer - clampedDt);
      if (this.fadeAssistTimer <= 0) {
        this.recoverFromTurtle();
      }
    }
    if (this.input.popSlack && !recoveredThisFrame && this.turtleState !== "recovering") {
      this.slackAmount = Math.min(1, this.slackAmount + 0.52);
    }
    if (this.axelState === "recovering" || this.turtleState === "recovering") {
      this.slackAmount = Math.max(0, this.slackAmount - clampedDt * 5.2);
    } else if (this.axelState === "spinning" || this.lazySusanActive) {
      this.slackAmount = Math.max(0.45, this.slackAmount);
    } else if (this.turtleState === "active" || this.fadeAssistTimer > 0) {
      this.slackAmount = Math.max(0.42, this.slackAmount - clampedDt * 0.15);
    } else if (relDownwindSpeed <= 0.25) {
      this.slackAmount = Math.min(1, this.slackAmount + clampedDt * (1.8 + Math.max(0, -relDownwindSpeed) * 0.45));
    } else if (giveGroundSpeed > 0.35 && this.apparentWindSpeed < 3.4) {
      this.slackAmount = Math.min(1, this.slackAmount + giveGroundSpeed * 0.32 * clampedDt);
    } else if (giveGroundSpeed > 0.5) {
      this.slackAmount = Math.min(0.75, this.slackAmount + giveGroundSpeed * 0.16 * clampedDt);
    } else if (gainGroundSpeed > 0.25 || pullFlare) {
      const burstBonus = this.input.backSprintBurst ? 4.5 : 0;
      const takeUpRate = 2.6 + gainGroundSpeed * 0.85 + (pullFlare ? 2 : 0) + burstBonus;
      this.slackAmount = Math.max(0, this.slackAmount - clampedDt * takeUpRate);
    } else if (this.apparentWindSpeed >= 2.2) {
      this.slackAmount = Math.max(0, this.slackAmount - clampedDt * (0.9 + this.apparentWindSpeed * 0.18));
    }
    if (this.snapStallHoldTimer > 0) {
      dPsi = 0;
      this.flatSpinVel *= Math.exp(-14 * clampedDt);
      dFlatSpin = this.flatSpinVel * clampedDt;
      this.flatSpinRad *= Math.exp(-10 * clampedDt);
      this.pitchTipVel = THREE2.MathUtils.lerp(
        this.pitchTipVel,
        (0.06 - this.pitchTipRad) * 11,
        1 - Math.exp(-12 * clampedDt)
      );
    } else if (this.axelState === "spinning") {
      const spinSpeed = 6.2 / Math.sqrt(Math.max(1, wrapFriction * 0.85));
      this.flatSpinVel = this.axelDir * spinSpeed;
      dFlatSpin = this.flatSpinVel * clampedDt;
      this.flatSpinRad += dFlatSpin;
      this.axelProgressRad += Math.abs(dFlatSpin);
      this.pitchTipVel = THREE2.MathUtils.lerp(
        this.pitchTipVel,
        (Math.PI * 0.48 - this.pitchTipRad) * 10.5,
        1 - Math.exp(-12 * clampedDt)
      );
      if (pullFlare && this.axelProgressRad >= Math.PI * 0.85 && this.axelProgressRad < Math.PI * 1.55) {
        this.headingPsi += Math.PI;
        this.flatSpinRad = 0;
        this.flatSpinVel = 0;
        this.axelState = "recovering";
        this.axelRecoverTimer = 0.34;
        if (!this.halfAxelAwarded && this.axelCooldown <= 0) {
          this.halfAxelAwarded = true;
          this.axelCooldown = 1.6;
          this.awardTrick("Half-Axel", 120, "Freestyle");
        }
      } else if (this.axelProgressRad >= Math.PI * 2 - 0.06) {
        this.flatSpinRad = 0;
        this.flatSpinVel = 0;
        this.axelState = "recovering";
        this.axelRecoverTimer = 0.4;
        this.slackAmount = 0.05;
        this.airspeed = Math.max(this.airspeed, 8.6);
        this.relaunchGraceTimer = Math.max(this.relaunchGraceTimer, 0.25);
        if (!this.axelAwarded && this.axelCooldown <= 0) {
          this.axelAwarded = true;
          this.halfAxelAwarded = true;
          this.axelCooldown = 1.8;
          this.awardTrick("Axel", 220, "Freestyle");
        }
      }
    } else if (this.axelState === "recovering") {
      this.axelRecoverTimer -= clampedDt;
      this.pitchTipVel = THREE2.MathUtils.lerp(
        this.pitchTipVel,
        -this.pitchTipRad * 10.5,
        1 - Math.exp(-12 * clampedDt)
      );
      this.flatSpinRad *= Math.exp(-14 * clampedDt);
      this.flatSpinVel = 0;
      const steerRate = this.smoothedSteer * 2.2 * turnResponsiveness + tearBias + wrapBias + snagYawBias;
      dPsi = steerRate * clampedDt;
      if (this.axelRecoverTimer <= 0) {
        this.axelState = "none";
        if (Math.abs(this.pitchTipRad) < 0.04) this.pitchTipRad = 0;
        this.flatSpinRad = 0;
      }
    } else if (this.lazySusanActive) {
      const spinSpeed = 5.8 / Math.sqrt(Math.max(1, wrapFriction * 0.85));
      this.flatSpinVel = this.lazySusanDir * spinSpeed;
      dFlatSpin = this.flatSpinVel * clampedDt;
      this.flatSpinRad += dFlatSpin;
      this.lazySusanProgressRad += Math.abs(dFlatSpin);
      this.pitchTipVel = THREE2.MathUtils.lerp(
        this.pitchTipVel,
        (-Math.PI * 0.5 - this.pitchTipRad) * 9,
        1 - Math.exp(-10 * clampedDt)
      );
      if (this.lazySusanProgressRad >= Math.PI * 2 - 0.06) {
        if (!this.lazySusanAwarded && this.lazySusanCooldown <= 0) {
          this.lazySusanAwarded = true;
          this.lazySusanCooldown = 2.2;
          this.awardTrick("Lazy Susan", 230, "Freestyle");
        }
        this.recoverFromTurtle();
      }
    } else if (this.turtleState === "recovering") {
      this.turtleRecoverTimer -= clampedDt;
      this.pitchTipVel = THREE2.MathUtils.lerp(
        this.pitchTipVel,
        -this.pitchTipRad * 11.5,
        1 - Math.exp(-13 * clampedDt)
      );
      this.flatSpinRad *= Math.exp(-14 * clampedDt);
      this.flatSpinVel = 0;
      const steerRate = this.smoothedSteer * 2.2 * turnResponsiveness + tearBias + wrapBias + snagYawBias;
      dPsi = steerRate * clampedDt;
      if (this.turtleRecoverTimer <= 0 || Math.abs(this.pitchTipRad) < 0.05) {
        this.turtleState = "none";
        this.pitchTipRad = 0;
        this.pitchTipVel = 0;
        this.flatSpinRad = 0;
        this.flatSpinVel = 0;
      }
    } else if (this.turtleState === "active") {
      dPsi = 0;
      this.flatSpinVel *= Math.exp(-12 * clampedDt);
      if (Math.abs(this.flatSpinVel) < 0.02) this.flatSpinVel = 0;
      dFlatSpin = this.flatSpinVel * clampedDt;
      this.flatSpinRad *= Math.exp(-8 * clampedDt);
      this.pitchTipVel = THREE2.MathUtils.lerp(
        this.pitchTipVel,
        (-Math.PI * 0.5 - this.pitchTipRad) * 7.2,
        1 - Math.exp(-9 * clampedDt)
      );
    } else {
      const steerRate = this.smoothedSteer * 2.55 * turnResponsiveness + tearBias + wrapBias + snagYawBias;
      dPsi = steerRate * clampedDt;
      this.flatSpinVel *= Math.exp(-6.5 * clampedDt);
      dFlatSpin = this.flatSpinVel * clampedDt;
      this.flatSpinRad += dFlatSpin;
      if (this.fadeAssistTimer > 0) {
        this.pitchTipVel = THREE2.MathUtils.lerp(
          this.pitchTipVel,
          (-Math.PI * 0.94 - this.pitchTipRad) * 6,
          1 - Math.exp(-7.5 * clampedDt)
        );
      } else if (this.slackAmount > 0.3) {
        this.pitchTipVel = THREE2.MathUtils.lerp(
          this.pitchTipVel,
          -this.pitchTipRad * 3.2,
          1 - Math.exp(-5 * clampedDt)
        );
      } else {
        this.pitchTipVel = THREE2.MathUtils.lerp(
          this.pitchTipVel,
          -this.pitchTipRad * 8.5,
          1 - Math.exp(-9.5 * clampedDt)
        );
        this.flatSpinRad *= Math.exp(-7.5 * clampedDt);
      }
    }
    this.pitchTipRad = THREE2.MathUtils.clamp(this.pitchTipRad + this.pitchTipVel * clampedDt, -Math.PI, Math.PI * 0.72);
    if (this.settings.controlScheme !== "mouse" && this.axelState === "none" && this.turtleState === "none" && !this.lazySusanActive && Math.abs(this.smoothedSteer) < 0.05 && Math.abs(tearBias) < 0.05 && this.slackAmount < 0.18) {
      const sinPsi = Math.sin(this.headingPsi);
      if (Math.cos(this.headingPsi) > -0.25) {
        dPsi -= sinPsi * 0.42 * clampedDt;
      }
    }
    this.headingPsi += dPsi;
    this.cumulativeTwistRad += dPsi + dFlatSpin;
    this.syncWrapCounters();
    const absWrapInt = Math.abs(this.wrapCount);
    if (absWrapInt >= spec.maxSafeWraps - 1 && this.wrapWarnShown < absWrapInt) {
      this.wrapWarnShown = absWrapInt;
      const dirTxt = this.wrapCount > 0 ? this.settings.controlScheme === "mouse" ? "Left (Mouse \u2190)" : "Left (A)" : this.settings.controlScheme === "mouse" ? "Right (Mouse \u2192)" : "Right (D)";
      this.callbacks.onToast?.(`Heavy Line Twist (${absWrapInt})! Spin ${dirTxt} to unwrap`, "warn");
    } else if (absWrapInt < Math.max(2, spec.maxSafeWraps - 2)) {
      this.wrapWarnShown = 0;
    }
    if (this.flightTimeSec > 1.2 && (absWraps >= spec.maxSafeWraps + 1.5 || absWraps >= spec.maxSafeWraps - 0.5 && this.tensionRatio > 0.78)) {
      this.snapLine(`${spec.name} sheared from ${absWrapInt} heavy wraps under load!`);
      return;
    }
    while (this.headingPsi > Math.PI) this.headingPsi -= Math.PI * 2;
    while (this.headingPsi < -Math.PI) this.headingPsi += Math.PI * 2;
    const fHat = new THREE2.Vector3().addScaledVector(eUp, Math.cos(this.headingPsi)).addScaledVector(eRight, Math.sin(this.headingPsi)).normalize();
    const kiteCondition = this.getKiteCondition();
    const tearPenalty = THREE2.MathUtils.clamp(0.45 + 0.55 * kiteCondition, 0.45, 1);
    const lightWindFactor = apparentWindMag < 5.5 ? spec.lightWindLiftBonus : 1;
    const minFlyWind = this.lineWeight === "light" ? 1.55 : this.lineWeight === "medium" ? 1.95 : 2.55;
    const sideDot = fHat.dot(windowAxis);
    const windowFactor = THREE2.MathUtils.clamp(Math.pow(windAlignment, 0.56), 0.14, 1);
    const zenithSailFactor = elevDeg >= 72 ? THREE2.MathUtils.clamp(0.48 + apparentWindMag / 10 * 0.16, 0.48, 0.68) : 0;
    const edgeRecoveryFactor = this.windowAngleDeg >= 68 && (sideDot > 0.1 || fHat.y < -0.22) ? THREE2.MathUtils.clamp(Math.max(sideDot, -fHat.y * 0.85), 0, 1) * 0.68 : 0;
    const effectiveWindowWind = apparentWindMag * Math.max(windowFactor, zenithSailFactor, edgeRecoveryFactor);
    const flareAoaDelta = pullFlare ? 14 : 0;
    const speedStreamline = THREE2.MathUtils.clamp((this.airspeed - 5.5) * 0.42, -3, 4);
    const targetAoa = THREE2.MathUtils.clamp(
      this.bridlePitchDeg + flareAoaDelta - speedStreamline + this.slackAmount * 12,
      5,
      56
    );
    this.aoaDeg = THREE2.MathUtils.lerp(this.aoaDeg, targetAoa, Math.min(1, clampedDt * 8));
    const aoaRad = THREE2.MathUtils.degToRad(this.aoaDeg);
    const stallDrop = this.aoaDeg > 37 ? Math.max(0.28, 1 - (this.aoaDeg - 37) * 0.055) : 1;
    const apparentKiteVec = new THREE2.Vector3().subVectors(relWind, this.kiteVelocity);
    const apparentKiteSpeed = apparentKiteVec.length();
    const apparentFactor = THREE2.MathUtils.clamp(
      apparentKiteSpeed / Math.max(1.5, apparentWindMag + 1),
      0.55,
      1.65
    );
    const headingUp = Math.max(0, Math.cos(this.headingPsi));
    const zenithClimbDamp = elevDeg > 70 ? THREE2.MathUtils.lerp(1, THREE2.MathUtils.clamp((86.5 - elevDeg) / 16.5, 0, 1), headingUp) : 1;
    const edgeOutDamp = this.windowAngleDeg > 76 && sideDot < 0 ? THREE2.MathUtils.clamp((89 - this.windowAngleDeg) / 13, 0.08, 1) : 1;
    const windowPower = Math.pow(windAlignment, 0.85);
    const backSprintPowerBoost = this.input.backSprintBurst && gainGroundSpeed > 1 ? 1.24 : 1;
    const aeroDrive = apparentWindMag * (0.32 + 0.92 * Math.max(windowPower, edgeRecoveryFactor * 0.72)) * apparentFactor * (0.95 + 0.58 * Math.cos(aoaRad)) * (0.55 + 0.85 * Math.sin(aoaRad)) * stallDrop * lightWindFactor * tearPenalty * zenithClimbDamp * edgeOutDamp * backSprintPowerBoost * (1 - this.slackAmount * 0.72);
    const gravityAlongF = -9.81 * fHat.y;
    const weightDragBoost = 1 + this.lineWeightSag * 1.25;
    const lineDrag = (spec.dragCoeff * this.lineLengthM * weightDragBoost + absWraps * 0.055 + (this.lineSnagged ? 0.35 : 0)) * this.airspeed;
    const flareBrake = pullFlare ? 5.8 : 0;
    const inCleanManeuver = this.axelState !== "none" || this.turtleState !== "none" || this.lazySusanActive || this.fadeAssistTimer > 0 || this.snapStallHoldTimer > 0;
    const isInsufficientWind = effectiveWindowWind < minFlyWind;
    const isHighAoaStall = this.aoaDeg > 38 && (apparentWindMag < 7.2 || pullFlare);
    const isSlackStalled = this.slackAmount > 0.36 && !inCleanManeuver;
    const isZenithParked = elevDeg >= 74 && Math.cos(this.headingPsi) > 0.55 && !isInsufficientWind && !isSlackStalled && !isHighAoaStall && !inCleanManeuver && Math.abs(this.smoothedSteer) < 0.2;
    const stalled = this.relaunchGraceTimer <= 0 && !inCleanManeuver && (isInsufficientWind || isHighAoaStall || isSlackStalled);
    if (this.snapStallHoldTimer > 0) {
      this.snapStallHoldTimer = Math.max(0, this.snapStallHoldTimer - clampedDt);
      this.kiteStatus = "stalled";
      this.statusReason = "Snap Stall \u2014 nose up, tips level. Walk forward to hold, pull to fly out.";
      this.airspeed = THREE2.MathUtils.lerp(this.airspeed, 1.2, Math.min(1, clampedDt * 6));
      this.slackAmount = Math.max(this.slackAmount, 0.38);
      this.pitchTipVel = THREE2.MathUtils.lerp(this.pitchTipVel, -this.pitchTipRad * 9, 1 - Math.exp(-10 * clampedDt));
      this.flatSpinVel *= Math.exp(-10 * clampedDt);
    } else if (this.axelState === "spinning") {
      this.kiteStatus = "flying";
      this.statusReason = "Axel \u2014 flat spin under slack!";
      this.airspeed = THREE2.MathUtils.lerp(this.airspeed, 1.6, Math.min(1, clampedDt * 5));
    } else if (this.axelState === "recovering") {
      this.kiteStatus = "flying";
      this.statusReason = "Axel clean fly-out!";
      this.airspeed = Math.max(this.airspeed, 8.6);
    } else if (this.lazySusanActive) {
      this.kiteStatus = "flying";
      this.statusReason = "Lazy Susan \u2014 Turtle 360\xB0!";
      this.airspeed = THREE2.MathUtils.lerp(this.airspeed, 2.2, Math.min(1, clampedDt * 4));
    } else if (this.turtleState === "recovering") {
      this.kiteStatus = "flying";
      this.statusReason = "Turtle pull-out \u2014 back in clean flight!";
      this.airspeed = Math.max(this.airspeed, 8.4);
    } else if (this.fadeAssistTimer > 0) {
      this.kiteStatus = "flying";
      this.statusReason = "Fade \u2014 belly up, nose toward you. Pull Back or Space to recover.";
      this.airspeed = THREE2.MathUtils.lerp(this.airspeed, 1.8, Math.min(1, clampedDt * 3.5));
    } else if (this.turtleState === "active") {
      const isSym = this.settings.controlScheme === "symmetric";
      const isMouse = this.settings.controlScheme === "mouse";
      const isDual = this.settings.controlScheme === "dualsense";
      this.kiteStatus = "flying";
      this.statusReason = isMouse ? "Turtle Float-Down \u2014 [S/\u2193], [Wheel \u2191] or [Space] to Recover" : isSym ? "Turtle Float-Down \u2014 [X/./\u2193], [Space] or [F] to Recover" : isDual ? "Turtle Float-Down \u2014 [L-Stick \u2193], [R1/\u2715] or [\u25B3] to Recover" : "Turtle Float-Down \u2014 [S], [Space] or [F] to Recover";
      this.airspeed = THREE2.MathUtils.lerp(this.airspeed, 1.8, Math.min(1, clampedDt * 4.5));
    } else if (stalled) {
      const isSym = this.settings.controlScheme === "symmetric";
      const isMouse = this.settings.controlScheme === "mouse";
      const backKey = isSym ? "[X / . / \u2193]" : isMouse ? "[S / \u2193]" : "[S]";
      this.kiteStatus = "stalled";
      this.statusReason = isSlackStalled ? isMouse ? "Slack Stall \u2014 Left-Click for Axel, or Walk Back [S / \u2193] to recover" : isSym ? "Slack Stall (Give Ground) \u2014 tap [Q] for Axel, or Walk Back [X / . / \u2193] to recover" : "Slack Stall (Give Ground) \u2014 tap [F]+[A or D] for Axel, or Walk Back [S] to recover" : isHighAoaStall ? `Flare Stall (${Math.round(this.aoaDeg)}\xB0) \u2014 release ${isMouse ? "[Right-Click / Space]" : "[Space]"} or Gain Ground ${backKey}` : relDownwindSpeed <= 0.35 ? `Outran Wind! Walk Back ${backKey} (Gain Ground) to rebuild apparent wind` : this.windowAngleDeg > 72 ? `Low Wind at Window Edge \u2014 Steer to Center or Walk Back ${backKey} (Gain Ground)!` : `Light Wind Stall \u2014 Walk Back ${backKey} (Gain Ground) for apparent wind!`;
      this.airspeed = Math.max(0.8, this.airspeed - 3.6 * clampedDt);
    } else {
      const steerKey = this.settings.controlScheme === "symmetric" ? "[S or ;]" : this.settings.controlScheme === "mouse" ? "[Move Mouse]" : "[A or D]";
      this.kiteStatus = "flying";
      this.statusReason = activeTunnel ? `Riding ${activeTunnel}` : isZenithParked ? `Zenith Park (12 o'clock) \u2014 Steer ${steerKey} to dive into the window` : this.input.backSprintBurst && gainGroundSpeed > 1 ? `Power Sprint Back (+${(gainGroundSpeed * MS_TO_MPH).toFixed(1)} mph boost!)` : gainGroundSpeed > 0.45 ? `Gaining Ground (+${(gainGroundSpeed * MS_TO_MPH).toFixed(1)} mph apparent wind)` : `${this.windZone} \u2022 Clean airflow`;
      const targetAirspeed = isZenithParked ? Math.max(1.2, aeroDrive * 0.45) : Math.max(2.6, aeroDrive * 1.35);
      const gravTerm = isZenithParked ? 0 : gravityAlongF * 0.38;
      const targetAccel = (targetAirspeed - this.airspeed) * 1.9 + gravTerm - lineDrag * 0.45 - flareBrake;
      this.airspeed = THREE2.MathUtils.clamp(this.airspeed + targetAccel * clampedDt, isZenithParked ? 0.6 : 2.2, 24.5);
    }
    this.kiteVelocity.copy(fHat).multiplyScalar(this.airspeed);
    const isInvertedFloat = Math.abs(this.pitchTipRad) > 1.8;
    let liftBalance;
    if (this.axelState === "spinning" || this.lazySusanActive) {
      liftBalance = 0.25;
      this.kiteVelocity.multiplyScalar(0.35);
    } else if (this.axelState === "recovering" || this.turtleState === "recovering") {
      liftBalance = 1.6;
    } else if (this.turtleState === "active") {
      const windCushion = THREE2.MathUtils.clamp(apparentWindMag * 0.14, 0.25, 1.05);
      const gentleSink = -(2.3 - windCushion);
      const leafSway = Math.sin(this.simTime * 2.3) * 0.52;
      this.kiteVelocity.set(
        eRight.x * leafSway + windowAxis.x * 0.55,
        gentleSink,
        eRight.z * leafSway + windowAxis.z * 0.55
      );
      liftBalance = 0;
    } else if (this.fadeAssistTimer > 0) {
      const windCushion = THREE2.MathUtils.clamp(apparentWindMag * 0.12, 0.2, 0.85);
      this.kiteVelocity.set(
        eRight.x * Math.sin(this.simTime * 1.9) * 0.35 + windowAxis.x * 0.4,
        -(1.45 - windCushion),
        eRight.z * Math.sin(this.simTime * 1.9) * 0.35 + windowAxis.z * 0.4
      );
      liftBalance = 0;
    } else if (this.relaunchGraceTimer > 0) {
      liftBalance = 3;
    } else if (stalled) {
      const windDeficit = Math.max(0, minFlyWind - effectiveWindowWind);
      liftBalance = isInvertedFloat ? -0.85 : -(1.45 + this.slackAmount * 0.85 + windDeficit * 0.65);
    } else if (isZenithParked) {
      const targetElev = 82;
      liftBalance = THREE2.MathUtils.clamp((targetElev - elevDeg) * 0.18, -0.6, 0.8);
    } else {
      const rawLift = Math.sin(aoaRad) * stallDrop * effectiveWindowWind * 0.82 * lightWindFactor * tearPenalty;
      const weightSink = this.lineWeightSag * 1.15;
      liftBalance = rawLift - 0.82 - weightSink;
      if (liftBalance > 0) {
        const diveLiftScale = THREE2.MathUtils.clamp((fHat.y + 0.55) / 0.85, 0.12, 1);
        liftBalance *= diveLiftScale;
      }
      if (elevDeg > 78 && liftBalance > 0) {
        liftBalance *= THREE2.MathUtils.clamp((86.5 - elevDeg) / 8.5, 0, 1);
      }
    }
    this.kiteVelocity.y += THREE2.MathUtils.clamp(liftBalance, -3.8, 3.8);
    if (this.slackAmount > 0.12 && relDownwindSpeed > 0.2) {
      this.kiteVelocity.addScaledVector(windowAxis, this.slackAmount * Math.min(2.2, relDownwindSpeed * 0.45));
    }
    if (tunnelTurbulence > 0) {
      this.kiteVelocity.x += Math.sin(this.simTime * 11.3) * tunnelTurbulence * 0.65;
      this.kiteVelocity.y += Math.cos(this.simTime * 9.7) * tunnelTurbulence * 0.42;
    }
    this.kitePos.addScaledVector(this.kiteVelocity, clampedDt);
    let snagClamped = false;
    const activeSnags = [];
    if (this.leftSnag.active) activeSnags.push(this.leftSnag);
    if (this.rightSnag.active) activeSnags.push(this.rightSnag);
    for (const snag of activeSnags) {
      const pVec = new THREE2.Vector3().subVectors(this.kitePos, snag.pivot);
      const pDist = pVec.length();
      if (pDist > 0.01 && pDist > snag.freeLength) {
        pVec.multiplyScalar(snag.freeLength / pDist);
        this.kitePos.copy(snag.pivot).add(pVec);
        const pHat = pVec.clone().normalize();
        const radVel = this.kiteVelocity.dot(pHat);
        if (radVel > 0) {
          this.kiteVelocity.addScaledVector(pHat, -radVel);
        }
        this.slackAmount = Math.max(0, this.slackAmount - clampedDt * 3.8);
        snagClamped = true;
      }
    }
    const newRVec = new THREE2.Vector3().subVectors(this.kitePos, this.hands);
    const newDist = newRVec.length();
    if (newDist > 0.01) {
      if (newDist > this.lineLengthM) {
        newRVec.multiplyScalar(this.lineLengthM / newDist);
        this.kitePos.copy(this.hands).add(newRVec);
        const rN = newRVec.clone().normalize();
        const radVel = this.kiteVelocity.dot(rN);
        if (radVel > 0) {
          this.kiteVelocity.addScaledVector(rN, -radVel);
        }
        this.slackAmount = Math.max(0, this.slackAmount - clampedDt * 3.2);
      } else if (!snagClamped && !stalled && this.slackAmount < 0.18 && giveGroundSpeed < 0.25 && apparentWindMag >= minFlyWind) {
        const effVec = new THREE2.Vector3().subVectors(this.kitePos, effectiveAnchor);
        const effDist = effVec.length();
        if (effDist > 0.2 && effDist < effectiveRadius) {
          const targetDist = THREE2.MathUtils.lerp(effDist, effectiveRadius, Math.min(1, clampedDt * 5.5));
          effVec.normalize().multiplyScalar(targetDist);
          this.kitePos.copy(effectiveAnchor).add(effVec);
        }
      }
    }
    const postR = new THREE2.Vector3().subVectors(this.kitePos, this.hands);
    const windProj = postR.dot(windowAxis);
    const minWindProj = Math.max(0.35, this.lineLengthM * 0.018);
    if (windProj < minWindProj) {
      postR.addScaledVector(windowAxis, minWindProj - windProj);
      if (postR.length() > this.lineLengthM) {
        postR.normalize().multiplyScalar(this.lineLengthM);
      }
      this.kitePos.copy(this.hands).add(postR);
    }
    this.actualDistM = this.kitePos.distanceTo(this.hands);
    this.sinkRateMs = Math.max(0, -this.kiteVelocity.y);
    const relSpeed = effectiveWindowWind + this.airspeed * 0.42;
    const aeroPull = 0.34 * relSpeed * relSpeed * (0.38 + Math.sin(aoaRad) * 0.96 * stallDrop) * (0.32 + 0.68 * windowPower) * (1 - (this.leftTear + this.rightTear) * 0.12);
    const centrifugalPull = 0.42 * this.airspeed * this.airspeed / Math.max(4, effectiveRadius);
    const flarePull = pullFlare ? 11 : 0;
    const pilotPullN = gainGroundSpeed * (this.input.backSprintBurst ? 7.8 : 5.2);
    const wrapTensionN = absWraps * 5.2 + Math.pow(Math.max(0, absWraps - 3.5), 1.55) * 7.2;
    let snagTensionN = 0;
    if (this.leftSnag.active) {
      snagTensionN += this.leftSnag.severity === "deep" ? 16 + Math.abs(this.leftSnag.wrapAngleRad) * 6.5 : 10.5;
      if (this.leftSnag.freeLength <= 1.35) snagTensionN += 28;
    }
    if (this.rightSnag.active) {
      snagTensionN += this.rightSnag.severity === "deep" ? 16 + Math.abs(this.rightSnag.wrapAngleRad) * 6.5 : 10.5;
      if (this.rightSnag.freeLength <= 1.35) snagTensionN += 28;
    }
    const slackScale = 1 - this.slackAmount * 0.88;
    const rawTension = (stalled ? Math.max(1.2, 2.5 + effectiveWindowWind * 1.4) : aeroPull + centrifugalPull + flarePull + pilotPullN) * slackScale + wrapTensionN + snagTensionN;
    this.tensionN = THREE2.MathUtils.lerp(this.tensionN, rawTension, 1 - Math.exp(-8 * clampedDt));
    const snagShareBias = (this.rightSnag.active ? this.rightSnag.severity === "deep" ? 0.24 : 0.15 : 0) - (this.leftSnag.active ? this.leftSnag.severity === "deep" ? 0.24 : 0.15 : 0);
    const targetRightShare = THREE2.MathUtils.clamp(
      0.5 + this.smoothedSteer * 0.28 + (this.rightTear - this.leftTear) * 0.12 + snagShareBias,
      0.1,
      0.9
    );
    this.smoothedRightShare = THREE2.MathUtils.lerp(
      this.smoothedRightShare,
      targetRightShare,
      1 - Math.exp(-12 * clampedDt)
    );
    this.rightTensionN = this.tensionN * this.smoothedRightShare;
    this.leftTensionN = this.tensionN * (1 - this.smoothedRightShare);
    const minLineHealth = Math.min(this.leftLineHealth, this.rightLineHealth);
    this.effectiveMaxTensionN = spec.maxTensionN * (0.35 + 0.65 * minLineHealth);
    this.tensionRatio = this.tensionN / Math.max(12, this.effectiveMaxTensionN);
    if (absWraps >= 3 && this.tensionN > 14) {
      const wrapWear = (absWraps - 2.2) * 9e-3 * Math.min(1.5, this.tensionRatio) * clampedDt;
      this.inflictLineWear("both", wrapWear);
    }
    if (this.flightTimeSec > 1.2 && this.tensionRatio > 0.82) {
      const loadWear = (this.tensionRatio - 0.82) * 0.065 * clampedDt;
      this.inflictLineWear("both", loadWear);
    }
    if (this.flightTimeSec > 1.2 && minLineHealth <= 0.05 && this.tensionN > 16) {
      this.snapLine(`${spec.name} frayed through from repeated abrasion & wear!`);
      return;
    }
    if (this.flightTimeSec > 1.2 && this.tensionRatio > 1) {
      this.overTensionTimer += clampedDt;
      if (this.overTensionTimer > 0.34 || this.tensionRatio > 1.32) {
        const wearNote = minLineHealth < 0.85 ? ` \u2014 frayed to ${Math.round(minLineHealth * 100)}%` : "";
        this.snapLine(
          `${spec.name} snapped at ${Math.round(this.tensionN)} N (Limit ${Math.round(this.effectiveMaxTensionN)} N${wearNote})!`
        );
        return;
      }
    } else {
      this.overTensionTimer = Math.max(0, this.overTensionTimer - clampedDt * 1.5);
    }
    if (this.flightTimeSec > 1.5 && this.tensionRatio > 0.92) {
      this.highStressTearTimer += clampedDt;
      if (this.highStressTearTimer > 1.2) {
        this.highStressTearTimer = 0;
        this.inflictTear(Math.random() < 0.5 ? "left" : "right", 0.22);
        this.inflictSparDamage(0.06);
      }
    } else {
      this.highStressTearTimer = 0;
    }
    this.updateKiteQuaternion(clampedDt);
    const groundYHere = getTerrainHeight(this.kitePos.x, this.kitePos.z);
    const altitudeAboveGround = Math.max(0, this.kitePos.y - groundYHere);
    this.landingReady = altitudeAboveGround < 3.8 && this.evaluateLandingEnvelope(this.sinkRateMs);
    if (this.resolveWorldCollisions(clampedDt)) {
      return;
    }
    if ((this.levelId === "pass" || this.levelId === "beach") && this.birdCooldown <= 0) {
      for (const bird of this.birds) {
        if (bird.position.distanceToSquared(this.kitePos) < 1.55 * 1.55) {
          this.birdCooldown = 3.5;
          this.tensionN += 22;
          this.airspeed = Math.max(3.5, this.airspeed * 0.65);
          this.headingPsi += (Math.random() < 0.5 ? -1 : 1) * 0.75;
          this.inflictTear(Math.random() < 0.5 ? "left" : "right", 0.28);
          this.inflictSparDamage(0.08);
          this.callbacks.onBirdHit?.();
          this.callbacks.onToast?.(
            this.levelId === "beach" ? "Seagull Strike! Sail panel torn" : "Bird Strike! Sail panel torn",
            "warn"
          );
          break;
        }
      }
    }
    if (this.kiteStatus === "flying" || this.kiteStatus === "stalled") {
      const kSegDx = this.kitePos.x - this.prevKitePos.x;
      const kSegDy = this.kitePos.y - this.prevKitePos.y;
      const kSegDz = this.kitePos.z - this.prevKitePos.z;
      const kSegLenSq = kSegDx * kSegDx + kSegDy * kSegDy + kSegDz * kSegDz;
      for (const gb of this.goldenBirds) {
        if (!gb.active) continue;
        let tHit = 1;
        if (kSegLenSq > 1e-6) {
          tHit = THREE2.MathUtils.clamp(
            ((gb.position.x - this.prevKitePos.x) * kSegDx + (gb.position.y - this.prevKitePos.y) * kSegDy + (gb.position.z - this.prevKitePos.z) * kSegDz) / kSegLenSq,
            0,
            1
          );
        }
        const dx = this.prevKitePos.x + kSegDx * tHit - gb.position.x;
        const dy = this.prevKitePos.y + kSegDy * tHit - gb.position.y;
        const dz = this.prevKitePos.z + kSegDz * tHit - gb.position.z;
        const hitRadius = 1.1 * gb.sizeScale + 0.65;
        if (dx * dx + dy * dy + dz * dz <= hitRadius * hitRadius) {
          gb.active = false;
          this.goldenBirdsHit += 1;
          if (this.comboTimer > 0) {
            this.comboCount += 1;
          } else {
            this.comboCount = 1;
          }
          this.comboTimer = 5.4;
          this.comboMultiplier = Math.min(2.5, 1 + (this.comboCount - 1) * 0.25);
          if (this.comboCount > this.bestCombo) this.bestCombo = this.comboCount;
          if (this.comboMultiplier > this.bestComboMultiplier) this.bestComboMultiplier = this.comboMultiplier;
          const pts = Math.round(gb.points * this.comboMultiplier);
          this.score += pts;
          this.callbacks.onGoldenBirdHit?.({
            points: pts,
            position: gb.position.clone(),
            sizeScale: gb.sizeScale,
            depthM: gb.depthM
          });
          const sizeTag = gb.sizeScale <= 0.8 ? "Small " : gb.sizeScale >= 1.25 ? "Large " : "";
          const comboStr = this.comboMultiplier > 1 ? ` ${this.comboMultiplier.toFixed(1)}x` : "";
          this.callbacks.onToast?.(`${sizeTag}Golden Bird! +${pts}${comboStr}`, "info");
        }
      }
    }
    if (this.kiteStatus === "flying" || this.kiteStatus === "stalled") {
      const segDx = this.kitePos.x - this.prevKitePos.x;
      const segDy = this.kitePos.y - this.prevKitePos.y;
      const segDz = this.kitePos.z - this.prevKitePos.z;
      const segLenSq = segDx * segDx + segDy * segDy + segDz * segDz;
      const kiteRelX = this.kitePos.x - this.hands.x;
      const kiteRelY = this.kitePos.y - this.hands.y;
      const kiteRelZ = this.kitePos.z - this.hands.z;
      const kiteDist = Math.hypot(kiteRelX, kiteRelY, kiteRelZ);
      const radialTolerance = Math.max(3.6, this.lineLengthM * 0.18);
      for (const gate of this.gates) {
        if (gate.passed) continue;
        const gcx = gate.position[0];
        const gcy = gate.position[1];
        const gcz = gate.position[2];
        let tSeg = 1;
        if (segLenSq > 1e-6) {
          tSeg = THREE2.MathUtils.clamp(
            ((gcx - this.prevKitePos.x) * segDx + (gcy - this.prevKitePos.y) * segDy + (gcz - this.prevKitePos.z) * segDz) / segLenSq,
            0,
            1
          );
        }
        const nearX = this.prevKitePos.x + segDx * tSeg - gcx;
        const nearY = this.prevKitePos.y + segDy * tSeg - gcy;
        const nearZ = this.prevKitePos.z + segDz * tSeg - gcz;
        const hitRadius3D = gate.radius * 1.05;
        let cleared = nearX * nearX + nearY * nearY + nearZ * nearZ <= hitRadius3D * hitRadius3D;
        if (!cleared && kiteDist > 1) {
          const gateRelX = gcx - this.hands.x;
          const gateRelY = gcy - this.hands.y;
          const gateRelZ = gcz - this.hands.z;
          const gateDist = Math.hypot(gateRelX, gateRelY, gateRelZ);
          if (gateDist > 1 && Math.abs(kiteDist - gateDist) <= radialTolerance) {
            const invGateDist = 1 / gateDist;
            const dirX = gateRelX * invGateDist;
            const dirY = gateRelY * invGateDist;
            const dirZ = gateRelZ * invGateDist;
            const proj = kiteRelX * dirX + kiteRelY * dirY + kiteRelZ * dirZ;
            if (proj > 0) {
              const perpX = kiteRelX - dirX * proj;
              const perpY = kiteRelY - dirY * proj;
              const perpZ = kiteRelZ - dirZ * proj;
              const coneRadius = gate.radius * 1.02 * (proj / gateDist);
              if (perpX * perpX + perpY * perpY + perpZ * perpZ <= coneRadius * coneRadius) {
                cleared = true;
              }
            }
          }
        }
        if (cleared) {
          gate.passed = true;
          gate.clearedAt = this.simTime;
          this.gatesCleared += 1;
          this.patternIdleTimer = 0;
          const inOrder = gate.orderIndex === this.nextExpectedGateOrder;
          if (!inOrder) {
            this.patternAllInOrder = false;
          }
          let nextOrder = this.gates.length;
          let clearedInPattern = 0;
          for (const g of this.gates) {
            if (g.passed) {
              clearedInPattern += 1;
            } else if (g.orderIndex < nextOrder) {
              nextOrder = g.orderIndex;
            }
          }
          this.nextExpectedGateOrder = nextOrder;
          if (this.comboTimer > 0) {
            this.comboCount += 1;
          } else {
            this.comboCount = 1;
          }
          this.comboTimer = 5.4;
          this.comboMultiplier = Math.min(2.5, 1 + (this.comboCount - 1) * 0.25);
          if (this.comboCount > this.bestCombo) this.bestCombo = this.comboCount;
          if (this.comboMultiplier > this.bestComboMultiplier) this.bestComboMultiplier = this.comboMultiplier;
          const patternComplete = clearedInPattern >= this.gates.length;
          const sequenceBonus = inOrder ? 65 : 0;
          const tunnelBonus = activeTunnel ? 75 : 0;
          const patternBonus = patternComplete ? this.patternAllInOrder ? 480 : 300 : 0;
          const basePts = gate.points + sequenceBonus + tunnelBonus + patternBonus;
          const pts = Math.round(basePts * this.comboMultiplier);
          this.score += pts;
          this.callbacks.onGateCleared?.({
            points: pts,
            position: new THREE2.Vector3(gcx, gcy, gcz),
            sequenceIndex: clearedInPattern - 1,
            inOrder,
            patternComplete,
            patternName: this.activePatternName,
            hue: gate.hue
          });
          const comboStr = this.comboMultiplier > 1 ? ` ${this.comboMultiplier.toFixed(1)}x` : "";
          if (patternComplete) {
            const perfLabel = this.patternAllInOrder ? "Perfect " : "";
            this.callbacks.onToast?.(
              `${perfLabel}${this.activePatternName}! +${pts}${comboStr}`,
              "info"
            );
            this.patternRespawnTimer = 0.85;
          } else {
            const seqTag = inOrder ? " \u2605" : "";
            this.callbacks.onToast?.(
              `Ring ${clearedInPattern}/${this.gates.length}${seqTag} +${pts}${comboStr}`,
              "info"
            );
          }
        }
      }
    }
    this.detectTricks(clampedDt, dPsi, dFlatSpin, windAlignment, altitudeAboveGround);
    const scoreRate = (activeTunnel ? 14 : 5) * (0.45 + this.tensionRatio * 0.55);
    this.score += scoreRate * clampedDt;
    if (this.score > this.bestScore) this.bestScore = Math.floor(this.score);
    if (this.flightTimeSec > this.bestTimeSec) this.bestTimeSec = this.flightTimeSec;
    if (this.gameMode === "progressive" && this.progressiveStatus === "active") {
      const stage = PROGRESSIVE_STAGES[this.progressiveStageIndex];
      this.stageTimeRemainingSec = Math.max(0, this.stageTimeRemainingSec - clampedDt);
      if (Math.floor(this.score) >= stage.targetScore) {
        this.completeProgressiveStage();
        return;
      }
      if (this.stageTimeRemainingSec <= 0) {
        this.failProgressiveStage(
          `Time expired at ${Math.floor(this.score).toLocaleString()} / ${stage.targetScore.toLocaleString()} pts!`
        );
        return;
      }
    }
  }
  evaluateLandingEnvelope(sinkRate) {
    const absHeading = Math.abs(this.headingPsi);
    const isUprightTwoPoint = absHeading < 0.62 && Math.abs(this.pitchTipRad) < 0.6;
    const isControlledPancake = this.pitchTipRad > 0.72 && absHeading < 0.8 && sinkRate < 2.1;
    const isLowSpeed = this.airspeed < 5.4 && sinkRate < 2.5;
    const isLowPower = this.windowAngleDeg > 70 || this.kiteStatus === "stalled" || this.slackAmount > 0.26 || this.input.pullFlare && this.airspeed < 4.6;
    return isLowSpeed && isLowPower && (isUprightTwoPoint || isControlledPancake);
  }
  getEffectiveTetherAnchor() {
    const lAct = this.leftSnag.active;
    const rAct = this.rightSnag.active;
    if (lAct && rAct) {
      return new THREE2.Vector3().addVectors(this.leftSnag.pivot, this.rightSnag.pivot).multiplyScalar(0.5);
    }
    if (lAct || rAct) {
      const snag = lAct ? this.leftSnag : this.rightSnag;
      const distToPivot = this.kitePos.distanceTo(snag.pivot);
      const tautWeight = THREE2.MathUtils.clamp((distToPivot - (snag.freeLength - 2.6)) / 2.6, 0.35, 1);
      const blend = snag.severity === "deep" ? Math.max(0.55, tautWeight) : tautWeight * 0.65;
      return new THREE2.Vector3().lerpVectors(this.hands, snag.pivot, blend);
    }
    return this.hands.clone();
  }
  getEffectiveTetherRadius() {
    const lAct = this.leftSnag.active;
    const rAct = this.rightSnag.active;
    if (lAct && rAct) {
      return Math.min(this.leftSnag.freeLength, this.rightSnag.freeLength);
    }
    if (lAct) return this.leftSnag.freeLength;
    if (rAct) return this.rightSnag.freeLength;
    return this.lineLengthM;
  }
  enforceAllTetherConstraints() {
    if (this.leftSnag.active) {
      const v = new THREE2.Vector3().subVectors(this.kitePos, this.leftSnag.pivot);
      if (v.length() > this.leftSnag.freeLength) {
        v.normalize().multiplyScalar(this.leftSnag.freeLength);
        this.kitePos.copy(this.leftSnag.pivot).add(v);
      }
    }
    if (this.rightSnag.active) {
      const v = new THREE2.Vector3().subVectors(this.kitePos, this.rightSnag.pivot);
      if (v.length() > this.rightSnag.freeLength) {
        v.normalize().multiplyScalar(this.rightSnag.freeLength);
        this.kitePos.copy(this.rightSnag.pivot).add(v);
      }
    }
    const rCheck = new THREE2.Vector3().subVectors(this.kitePos, this.hands);
    if (rCheck.length() > this.lineLengthM) {
      rCheck.normalize().multiplyScalar(this.lineLengthM);
      this.kitePos.copy(this.hands).add(rCheck);
    }
  }
  deflectHeadingFromVelocity() {
    const anchor = this.getEffectiveTetherAnchor();
    const rHat = new THREE2.Vector3().subVectors(this.kitePos, anchor);
    if (rHat.lengthSq() < 1e-4) return;
    rHat.normalize();
    const worldUp = new THREE2.Vector3(0, 1, 0);
    let eRight = new THREE2.Vector3().crossVectors(rHat, worldUp);
    if (eRight.lengthSq() < 1e-4) eRight.set(1, 0, 0);
    else eRight.normalize();
    const eUp = new THREE2.Vector3().crossVectors(eRight, rHat).normalize();
    const vRight = this.kiteVelocity.dot(eRight);
    const vUp = this.kiteVelocity.dot(eUp);
    if (Math.hypot(vRight, vUp) > 0.25) {
      this.headingPsi = Math.atan2(vRight, vUp);
    }
  }
  getObstacleLabel(kind, hitPart) {
    if (kind === "tree") return hitPart === "trunk" ? "Pine Trunk" : "Pine Tree";
    if (kind === "palm") return hitPart === "trunk" ? "Palm Trunk" : "Palm Fronds";
    if (kind === "umbrella") return "Beach Umbrella";
    if (kind === "tower") return "Lifeguard Tower";
    if (kind === "signpost") return "Trail Signpost";
    if (kind === "pillar") return "Rock Pillar";
    if (kind === "log") return this.levelId === "beach" ? "Driftwood Log" : "Fallen Log";
    if (kind === "beachgoer") return "Beachgoer";
    if (kind === "boulder") return this.levelId === "beach" ? "Coastal Rock" : "Alpine Boulder";
    if (kind === "cliff") return "Cliff Face";
    return "Obstacle";
  }
  isSegmentClearOfObstacle(start, end, kind, id, sagDrop) {
    const segLen = start.distanceTo(end);
    if (segLen < 0.75) return true;
    const steps = Math.max(16, Math.ceil(segLen / 0.4));
    const minT = Math.min(0.15, 0.35 / segLen);
    const maxT = 1 - minT;
    const pt = new THREE2.Vector3();
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (t < minT || t > maxT) continue;
      pt.lerpVectors(start, end, t);
      pt.y -= Math.sin(t * Math.PI) * sagDrop;
      const hit = sampleSingleObstacleCollision(kind, id, pt, 0.06);
      if (hit.hit) return false;
    }
    return true;
  }
  updateSingleLineSnag(side, snag, hand, bridle, prevHand, prevBridle, sagDrop, dt) {
    if (snag.cooldown > 0) {
      snag.cooldown = Math.max(0, snag.cooldown - dt);
    }
    const sideLabel = side === "left" ? "Left" : "Right";
    const sideTension = side === "left" ? this.leftTensionN : this.rightTensionN;
    if (snag.active && snag.obstacleKind !== "none") {
      snag.snagDuration += dt;
      snag.tautLengthFromPilot = hand.distanceTo(snag.pivot);
      const currAngle = Math.atan2(
        bridle.z - snag.obstacleCenter.z,
        bridle.x - snag.obstacleCenter.x
      );
      let dAngle = currAngle - snag.lastKiteAngle;
      while (dAngle > Math.PI) dAngle -= Math.PI * 2;
      while (dAngle < -Math.PI) dAngle += Math.PI * 2;
      snag.wrapAngleRad += dAngle;
      snag.lastKiteAngle = currAngle;
      const wrapRadius = getObstacleWrapRadius(snag.obstacleKind, snag.obstacleId, snag.pivot.y);
      const wrapArcLen = Math.abs(snag.wrapAngleRad) * wrapRadius;
      snag.freeLength = Math.max(1.2, this.lineLengthM - snag.tautLengthFromPilot - wrapArcLen);
      if (snag.severity === "deep" && snag.tautLengthFromPilot > this.lineLengthM - 1.2) {
        const overStretch = snag.tautLengthFromPilot - (this.lineLengthM - 1.2);
        this.tensionN += overStretch * 36 * dt;
        this.inflictLineWear(side, 0.08 * dt);
      }
      const isFoliageTree = snag.obstacleKind === "tree" || snag.obstacleKind === "palm";
      const wearRate = snag.obstacleKind === "beachgoer" ? 4e-3 : isFoliageTree ? snag.severity === "deep" ? 0.052 : 0.018 : snag.obstacleKind === "umbrella" ? 0.045 : 0.095;
      this.inflictLineWear(side, wearRate * dt);
      const toHand = new THREE2.Vector3().subVectors(hand, snag.pivot).normalize();
      const toBridle = new THREE2.Vector3().subVectors(bridle, snag.pivot).normalize();
      const bendVec = new THREE2.Vector3().addVectors(toHand, toBridle);
      const pullingAway = bendVec.dot(snag.normal) > -0.02;
      if (snag.severity === "foliage" && (isFoliageTree || snag.obstacleKind === "beachgoer")) {
        let escalated = isFoliageTree && Math.abs(snag.wrapAngleRad) > 0.85;
        if (!escalated && isFoliageTree) {
          const obsScale = snag.obstacleKind === "palm" ? PALM_SPECS[snag.obstacleId]?.scale ?? 1 : getActiveTrees()[snag.obstacleId]?.scale ?? 1;
          const midPt = new THREE2.Vector3();
          for (const frac of [0.35, 0.55, 0.75]) {
            midPt.lerpVectors(hand, bridle, frac);
            const deepCheck = sampleSingleObstacleCollision(snag.obstacleKind, snag.obstacleId, midPt, 0.08);
            if (deepCheck.hit && (deepCheck.hitPart === "trunk" || deepCheck.penetration > 0.38 * obsScale)) {
              escalated = true;
              snag.hitPart = deepCheck.hitPart;
              snag.pivot.copy(midPt).addScaledVector(deepCheck.normal, deepCheck.penetration + 0.06);
              snag.normal.copy(deepCheck.normal);
              getObstacleCenter(snag.obstacleKind, snag.obstacleId, snag.pivot.y, snag.obstacleCenter);
              break;
            }
          }
        }
        if (escalated) {
          snag.severity = "deep";
          this.callbacks.onLineSnag?.(side, "deep", snag.pivot.clone());
          const treeWord = snag.obstacleKind === "palm" ? "palm tree" : "pine";
          this.callbacks.onToast?.(
            `${sideLabel} line snagged deep in ${treeWord}! Fly back around or press [T] Drone`,
            "warn"
          );
          return false;
        }
        const chordClear2 = this.isSegmentClearOfObstacle(hand, bridle, snag.obstacleKind, snag.obstacleId, sagDrop);
        const tensionPullLoose = snag.snagDuration >= 0.16 && sideTension >= snag.foliageBreakTensionN;
        const durationPullLoose = snag.snagDuration >= (snag.obstacleKind === "beachgoer" ? 0.32 : 0.55);
        if (tensionPullLoose || durationPullLoose || pullingAway && chordClear2 && snag.snagDuration >= 0.12) {
          const oldPivot = snag.pivot.clone();
          const wasPalm = snag.obstacleKind === "palm";
          const wasPerson = snag.obstacleKind === "beachgoer";
          this.headingPsi += side === "left" ? -0.14 : 0.14;
          if (!wasPerson) this.inflictLineWear(side, 0.012);
          snag.active = false;
          snag.severity = "none";
          snag.obstacleKind = "none";
          snag.obstacleId = -1;
          snag.hitPart = "none";
          snag.wrapAngleRad = 0;
          snag.snagDuration = 0;
          snag.freeLength = this.lineLengthM;
          snag.cooldown = 0.45;
          this.callbacks.onLineUnsnag?.(side, true, oldPivot);
          if (this.lineSnagWarnCooldown <= 0) {
            this.lineSnagWarnCooldown = 1.6;
            const freeMsg = wasPerson ? `${sideLabel} line cleared beachgoer!` : wasPalm ? `${sideLabel} line pulled free from palm fronds!` : `${sideLabel} line pulled free from outer branches!`;
            this.callbacks.onToast?.(freeMsg, "info");
          }
        }
        return false;
      }
      const chordClear = Math.abs(snag.wrapAngleRad) < 0.42 && this.isSegmentClearOfObstacle(hand, bridle, snag.obstacleKind, snag.obstacleId, sagDrop);
      if (chordClear && (pullingAway || Math.abs(snag.wrapAngleRad) < 0.2)) {
        const oldPivot = snag.pivot.clone();
        const label = this.getObstacleLabel(snag.obstacleKind, snag.hitPart);
        snag.active = false;
        snag.severity = "none";
        snag.obstacleKind = "none";
        snag.obstacleId = -1;
        snag.hitPart = "none";
        snag.wrapAngleRad = 0;
        snag.snagDuration = 0;
        snag.freeLength = this.lineLengthM;
        snag.cooldown = 0.35;
        this.callbacks.onLineUnsnag?.(side, false, oldPivot);
        this.callbacks.onToast?.(`${sideLabel} line unwrapped from ${label}!`, "info");
        return false;
      }
      if (isFoliageTree && (Math.abs(snag.wrapAngleRad) >= Math.PI * 1.45 || snag.hitPart === "canopy" && snag.snagDuration > 3.8 && Math.abs(snag.wrapAngleRad) > 0.95)) {
        this.inflictLineWear(side, 0.08);
        this.inflictSparDamage(0.08);
        this.kiteStatus = "tangled";
        const treeLabel = snag.obstacleKind === "palm" ? "palm fronds" : "pine";
        this.statusReason = `${sideLabel} line wrapped deep in ${treeLabel}! Press [T] for Rescue Drone`;
        this.rescueTargetPos.copy(snag.pivot);
        this.callbacks.onTangle?.(snag.obstacleId);
        this.callbacks.onToast?.(
          `${sideLabel} Line Tangled in ${snag.obstacleKind === "palm" ? "Palm Tree" : "Pine"}! Press [T] for Rescue Drone`,
          "warn"
        );
        this.updateKiteQuaternion(dt);
        return true;
      }
      return false;
    }
    if (snag.cooldown > 0) return false;
    const sweepSteps = this.hasPrevLinePts ? 3 : 1;
    const sStart = new THREE2.Vector3();
    const sEnd = new THREE2.Vector3();
    const samplePt = new THREE2.Vector3();
    for (let sw = 1; sw <= sweepSteps; sw++) {
      const alpha = sw / sweepSteps;
      if (this.hasPrevLinePts) {
        sStart.lerpVectors(prevHand, hand, alpha);
        sEnd.lerpVectors(prevBridle, bridle, alpha);
      } else {
        sStart.copy(hand);
        sEnd.copy(bridle);
      }
      const segLen = sStart.distanceTo(sEnd);
      if (segLen < 0.75) continue;
      const samples = Math.max(20, Math.ceil(segLen / 0.38));
      const minT = Math.min(0.14, 0.35 / segLen);
      const maxT = 1 - minT;
      for (let i = 1; i < samples; i++) {
        const t = i / samples;
        if (t < minT || t > maxT) continue;
        samplePt.lerpVectors(sStart, sEnd, t);
        samplePt.y -= Math.sin(t * Math.PI) * sagDrop;
        const hit = sampleAnyObstacleCollision(samplePt, 0.1);
        if (hit.hit && hit.kind !== "none") {
          let severity = "deep";
          if (hit.kind === "tree") {
            const tree = getActiveTrees()[hit.id];
            if (tree && hit.hitPart === "canopy") {
              const horizDist = Math.hypot(samplePt.x - tree.position[0], samplePt.z - tree.position[2]);
              const outerR = getObstacleWrapRadius("tree", hit.id, samplePt.y);
              const isOuterCanopy = hit.penetration <= 0.35 * tree.scale && horizDist >= outerR * 0.58;
              severity = isOuterCanopy ? "foliage" : "deep";
            }
          } else if (hit.kind === "palm") {
            const palm = PALM_SPECS[hit.id];
            if (palm && hit.hitPart === "canopy") {
              const horizDist = Math.hypot(samplePt.x - palm.crownCenter[0], samplePt.z - palm.crownCenter[2]);
              const isOuterFronds = hit.penetration <= 0.45 * palm.scale && horizDist >= 1.35 * palm.scale;
              severity = isOuterFronds ? "foliage" : "deep";
            }
          } else if (hit.kind === "beachgoer") {
            severity = "foliage";
          }
          snag.active = true;
          snag.severity = severity;
          snag.obstacleKind = hit.kind;
          snag.obstacleId = hit.id;
          snag.hitPart = hit.hitPart;
          snag.pivot.copy(samplePt).addScaledVector(hit.normal, hit.penetration + 0.06);
          snag.normal.copy(hit.normal);
          getObstacleCenter(hit.kind, hit.id, snag.pivot.y, snag.obstacleCenter);
          snag.lastKiteAngle = Math.atan2(
            bridle.z - snag.obstacleCenter.z,
            bridle.x - snag.obstacleCenter.x
          );
          snag.wrapAngleRad = 0;
          snag.snagDuration = 0;
          snag.tautLengthFromPilot = hand.distanceTo(snag.pivot);
          snag.freeLength = Math.max(1.2, this.lineLengthM - snag.tautLengthFromPilot);
          snag.foliageBreakTensionN = hit.kind === "beachgoer" ? 14 : 24 + Math.random() * 14;
          const nickWear = hit.kind === "beachgoer" ? 4e-3 : hit.kind === "tree" || hit.kind === "palm" ? severity === "deep" ? 0.032 : 0.012 : 0.048;
          this.inflictLineWear(side, nickWear);
          this.headingPsi += (side === "left" ? -1 : 1) * (severity === "deep" ? 0.22 : 0.14);
          this.airspeed = Math.max(2.2, this.airspeed * (severity === "deep" ? 0.78 : 0.88));
          this.callbacks.onLineSnag?.(side, severity, snag.pivot.clone());
          if (hit.kind === "beachgoer" && this.lineSnagWarnCooldown <= 0) {
            this.lineSnagWarnCooldown = 2;
            this.callbacks.onToast?.(`Watch out! ${sideLabel} line brushed a beachgoer!`, "warn");
          } else if (severity === "deep" && this.lineSnagWarnCooldown <= 0) {
            this.lineSnagWarnCooldown = 2;
            const label = this.getObstacleLabel(hit.kind, hit.hitPart);
            this.callbacks.onToast?.(
              `${sideLabel} line snagged on ${label}! Reverse flight to unwrap or [T] Drone`,
              "warn"
            );
          }
          return false;
        }
      }
    }
    return false;
  }
  resolveWorldCollisions(dt) {
    const sampleOffsets = [
      new THREE2.Vector3(0, 0, 0),
      new THREE2.Vector3(0, 0.72, 0),
      new THREE2.Vector3(-1.18, -0.1, 0),
      new THREE2.Vector3(1.18, -0.1, 0),
      new THREE2.Vector3(0, -0.48, 0)
    ];
    let minObsClearance = Infinity;
    let nearestObsKey = "";
    for (const offset of sampleOffsets) {
      const pt = offset.clone().applyQuaternion(this.kiteQuat).add(this.kitePos);
      const cliffHit = sampleCliffCollision(pt, 0.28);
      if (cliffHit.clearance < minObsClearance) {
        minObsClearance = cliffHit.clearance;
        nearestObsKey = `cliff_${cliffHit.buttressId}`;
      }
      if (cliffHit.hit) {
        this.kitePos.addScaledVector(cliffHit.normal, cliffHit.penetration + 0.14);
        this.enforceAllTetherConstraints();
        const impactSpeed = Math.max(0, -this.kiteVelocity.dot(cliffHit.normal));
        const vn = this.kiteVelocity.dot(cliffHit.normal);
        if (vn < 0) {
          this.kiteVelocity.addScaledVector(cliffHit.normal, -1.42 * vn);
        }
        this.airspeed = Math.max(2.5, this.airspeed * 0.55);
        this.deflectHeadingFromVelocity();
        if (this.impactCooldown <= 0) {
          this.impactCooldown = 0.85;
          this.callbacks.onImpact?.(impactSpeed);
          if (impactSpeed > 11.5) {
            this.snapLine("Crashed into canyon cliff face!");
            return true;
          }
          if (impactSpeed > 3.2) {
            this.inflictTear(pt.x < this.kitePos.x ? "left" : "right", Math.min(0.4, 0.14 + impactSpeed * 0.025));
            this.inflictSparDamage(Math.min(0.22, 0.06 + impactSpeed * 0.015));
            this.callbacks.onToast?.("Cliff Scrape! Sail & frame damaged", "warn");
          } else {
            this.callbacks.onToast?.("Deflected off cliff wall!", "warn");
          }
          if (this.leftTear + this.rightTear >= 1.5 || this.sparHealth <= 0.08) {
            this.snapLine("Sail & frame shredded from repeated cliff impacts!");
            return true;
          }
        }
        this.updateKiteQuaternion(dt);
        break;
      }
    }
    for (const offset of sampleOffsets) {
      const pt = offset.clone().applyQuaternion(this.kiteQuat).add(this.kitePos);
      const bHit = sampleBoulderCollision(pt, 0.26);
      if (bHit.clearance < minObsClearance) {
        minObsClearance = bHit.clearance;
        nearestObsKey = `boulder_${bHit.boulderId}`;
      }
      if (bHit.hit) {
        this.kitePos.addScaledVector(bHit.normal, bHit.penetration + 0.14);
        this.enforceAllTetherConstraints();
        const vn = this.kiteVelocity.dot(bHit.normal);
        if (vn < 0) {
          this.kiteVelocity.addScaledVector(bHit.normal, -1.4 * vn);
        }
        const impactSpeed = Math.max(0, -vn);
        this.airspeed = Math.max(2, this.airspeed * 0.55);
        this.deflectHeadingFromVelocity();
        if (this.impactCooldown <= 0) {
          this.impactCooldown = 0.85;
          this.callbacks.onImpact?.(impactSpeed);
          if (impactSpeed > 11) {
            this.snapLine("Slammed into alpine boulder!");
            return true;
          }
          if (impactSpeed > 3) {
            this.inflictTear(pt.x < this.kitePos.x ? "left" : "right", 0.18);
            this.inflictSparDamage(Math.min(0.2, 0.06 + impactSpeed * 0.015));
            this.callbacks.onToast?.("Boulder Strike! Sail & spar damaged", "warn");
          } else {
            this.callbacks.onToast?.("Clipped alpine boulder!", "warn");
          }
        }
        this.updateKiteQuaternion(dt);
        break;
      }
    }
    for (const offset of sampleOffsets) {
      const pt = offset.clone().applyQuaternion(this.kiteQuat).add(this.kitePos);
      const treeHit = sampleTreeCollision(pt, 0.28);
      if (treeHit.clearance < minObsClearance) {
        minObsClearance = treeHit.clearance;
        nearestObsKey = `tree_${treeHit.treeId}`;
      }
      if (treeHit.hit) {
        if (treeHit.hitPart === "trunk") {
          this.kitePos.addScaledVector(treeHit.normal, treeHit.penetration + 0.14);
          this.enforceAllTetherConstraints();
          const impactSpeed = Math.max(this.airspeed * 0.7, -this.kiteVelocity.dot(treeHit.normal));
          const vn = this.kiteVelocity.dot(treeHit.normal);
          if (vn < 0) this.kiteVelocity.addScaledVector(treeHit.normal, -1.45 * vn);
          this.airspeed = Math.max(2.2, this.airspeed * 0.5);
          this.deflectHeadingFromVelocity();
          if (this.impactCooldown <= 0) {
            this.impactCooldown = 0.9;
            this.callbacks.onImpact?.(impactSpeed);
            if (impactSpeed > 11.5) {
              this.snapLine("Slammed into pine trunk!");
              return true;
            }
            this.inflictTear(pt.x < this.kitePos.x ? "left" : "right", 0.25);
            this.inflictSparDamage(0.14);
            this.callbacks.onToast?.("Tree Trunk Hit! Sail & frame damaged", "warn");
          }
          this.updateKiteQuaternion(dt);
          break;
        } else {
          if (treeHit.penetration > 0.24 || this.airspeed >= 5.4) {
            this.kiteStatus = "tangled";
            this.statusReason = "Tangled in pine branches! Press [T] for Rescue Drone";
            this.rescueTargetPos.copy(this.kitePos);
            this.callbacks.onTangle?.(treeHit.treeId);
            this.callbacks.onToast?.("Tangled in Pine! Press [T] for Rescue Drone", "warn");
            this.updateKiteQuaternion(dt);
            return true;
          } else {
            this.kitePos.addScaledVector(treeHit.normal, treeHit.penetration + 0.1);
            this.enforceAllTetherConstraints();
            const vn = this.kiteVelocity.dot(treeHit.normal);
            if (vn < 0) this.kiteVelocity.addScaledVector(treeHit.normal, -1.2 * vn);
            this.airspeed = Math.max(2, this.airspeed * 0.65);
            this.deflectHeadingFromVelocity();
            if (this.impactCooldown <= 0) {
              this.impactCooldown = 0.9;
              this.callbacks.onToast?.("Brushed pine needles!", "warn");
            }
            this.updateKiteQuaternion(dt);
            break;
          }
        }
      }
    }
    if (this.levelId === "beach") {
      for (const offset of sampleOffsets) {
        const pt = offset.clone().applyQuaternion(this.kiteQuat).add(this.kitePos);
        const palmHit = samplePalmCollision(pt, 0.28);
        if (palmHit.clearance < minObsClearance) {
          minObsClearance = palmHit.clearance;
          nearestObsKey = `palm_${palmHit.treeId}`;
        }
        if (palmHit.hit) {
          if (palmHit.hitPart === "trunk") {
            this.kitePos.addScaledVector(palmHit.normal, palmHit.penetration + 0.14);
            this.enforceAllTetherConstraints();
            const impactSpeed = Math.max(this.airspeed * 0.7, -this.kiteVelocity.dot(palmHit.normal));
            const vn = this.kiteVelocity.dot(palmHit.normal);
            if (vn < 0) this.kiteVelocity.addScaledVector(palmHit.normal, -1.42 * vn);
            this.airspeed = Math.max(2.2, this.airspeed * 0.5);
            this.deflectHeadingFromVelocity();
            if (this.impactCooldown <= 0) {
              this.impactCooldown = 0.9;
              this.callbacks.onImpact?.(impactSpeed);
              if (impactSpeed > 11.5) {
                this.snapLine("Slammed into palm trunk!");
                return true;
              }
              this.inflictTear(pt.x < this.kitePos.x ? "left" : "right", 0.22);
              this.inflictSparDamage(0.12);
              this.callbacks.onToast?.("Palm Trunk Hit! Sail & frame damaged", "warn");
            }
            this.updateKiteQuaternion(dt);
            break;
          } else {
            if (palmHit.penetration > 0.34 || this.airspeed >= 5.6) {
              this.kiteStatus = "tangled";
              this.statusReason = "Tangled in palm fronds! Press [T] for Rescue Drone";
              this.rescueTargetPos.copy(this.kitePos);
              this.callbacks.onTangle?.(palmHit.treeId);
              this.callbacks.onToast?.("Tangled in Palm Fronds! Press [T] for Rescue Drone", "warn");
              this.updateKiteQuaternion(dt);
              return true;
            } else {
              this.kitePos.addScaledVector(palmHit.normal, palmHit.penetration + 0.12);
              this.enforceAllTetherConstraints();
              const vn = this.kiteVelocity.dot(palmHit.normal);
              if (vn < 0) this.kiteVelocity.addScaledVector(palmHit.normal, -1.2 * vn);
              this.airspeed = Math.max(2, this.airspeed * 0.68);
              this.deflectHeadingFromVelocity();
              if (this.impactCooldown <= 0) {
                this.impactCooldown = 0.9;
                this.callbacks.onToast?.("Brushed palm fronds!", "warn");
              }
              this.updateKiteQuaternion(dt);
              break;
            }
          }
        }
        const umbHit = sampleUmbrellaCollision(pt, 0.26);
        if (umbHit.clearance < minObsClearance) {
          minObsClearance = umbHit.clearance;
          nearestObsKey = `umbrella_${umbHit.id}`;
        }
        if (umbHit.hit) {
          this.kitePos.addScaledVector(umbHit.normal, umbHit.penetration + 0.14);
          this.enforceAllTetherConstraints();
          const vn = this.kiteVelocity.dot(umbHit.normal);
          if (vn < 0) this.kiteVelocity.addScaledVector(umbHit.normal, -1.35 * vn);
          const impactSpeed = Math.max(0, -vn);
          this.airspeed = Math.max(2.2, this.airspeed * 0.58);
          this.deflectHeadingFromVelocity();
          if (this.impactCooldown <= 0) {
            this.impactCooldown = 0.85;
            this.callbacks.onImpact?.(impactSpeed);
            if (impactSpeed > 4.2) {
              this.inflictTear(pt.x < this.kitePos.x ? "left" : "right", 0.12);
              this.inflictSparDamage(0.08);
            }
            this.callbacks.onToast?.("Bounced off beach umbrella!", "warn");
          }
          this.updateKiteQuaternion(dt);
          break;
        }
        const bgHit = sampleBeachgoerCollision(pt, 0.28);
        if (bgHit.clearance < minObsClearance) {
          minObsClearance = bgHit.clearance;
          nearestObsKey = `beachgoer_${bgHit.id}`;
        }
        if (bgHit.hit) {
          this.kitePos.addScaledVector(bgHit.normal, bgHit.penetration + 0.18);
          this.enforceAllTetherConstraints();
          const vn = this.kiteVelocity.dot(bgHit.normal);
          if (vn < 0) this.kiteVelocity.addScaledVector(bgHit.normal, -1.35 * vn);
          this.airspeed = Math.max(2.4, this.airspeed * 0.62);
          this.deflectHeadingFromVelocity();
          if (this.impactCooldown <= 0) {
            this.impactCooldown = 0.95;
            this.callbacks.onImpact?.(3.2);
            this.callbacks.onToast?.("Watch out! Kite brushed a beachgoer!", "warn");
          }
          this.updateKiteQuaternion(dt);
          break;
        }
      }
    }
    for (const offset of sampleOffsets) {
      const pt = offset.clone().applyQuaternion(this.kiteQuat).add(this.kitePos);
      if (this.levelId === "pass") {
        const pHit = sampleRockPillarCollision(pt, 0.28);
        if (pHit.clearance < minObsClearance) {
          minObsClearance = pHit.clearance;
          nearestObsKey = `pillar_${pHit.id}`;
        }
        if (pHit.hit) {
          this.kitePos.addScaledVector(pHit.normal, pHit.penetration + 0.14);
          this.enforceAllTetherConstraints();
          const vn = this.kiteVelocity.dot(pHit.normal);
          if (vn < 0) this.kiteVelocity.addScaledVector(pHit.normal, -1.42 * vn);
          const impactSpeed = Math.max(0, -vn);
          this.airspeed = Math.max(2.2, this.airspeed * 0.54);
          this.deflectHeadingFromVelocity();
          if (this.impactCooldown <= 0) {
            this.impactCooldown = 0.85;
            this.callbacks.onImpact?.(impactSpeed);
            if (impactSpeed > 11.2) {
              this.snapLine("Slammed into jagged rock pillar!");
              return true;
            }
            if (impactSpeed > 3) {
              this.inflictTear(pt.x < this.kitePos.x ? "left" : "right", 0.2);
              this.inflictSparDamage(Math.min(0.22, 0.07 + impactSpeed * 0.015));
              this.callbacks.onToast?.("Rock Pillar Strike! Sail & spar damaged", "warn");
            } else {
              this.callbacks.onToast?.("Deflected off rock pillar!", "warn");
            }
          }
          this.updateKiteQuaternion(dt);
          break;
        }
      }
      if (this.levelId === "pass" || this.levelId === "beach") {
        const lHit = sampleFallenLogCollision(pt, 0.25);
        if (lHit.clearance < minObsClearance) {
          minObsClearance = lHit.clearance;
          nearestObsKey = `log_${lHit.id}`;
        }
        if (lHit.hit) {
          this.kitePos.addScaledVector(lHit.normal, lHit.penetration + 0.14);
          this.enforceAllTetherConstraints();
          const vn = this.kiteVelocity.dot(lHit.normal);
          if (vn < 0) this.kiteVelocity.addScaledVector(lHit.normal, -1.36 * vn);
          const impactSpeed = Math.max(0, -vn);
          this.airspeed = Math.max(2, this.airspeed * 0.58);
          this.deflectHeadingFromVelocity();
          if (this.impactCooldown <= 0) {
            this.impactCooldown = 0.85;
            this.callbacks.onImpact?.(impactSpeed);
            const logLabel = this.levelId === "beach" ? "driftwood log" : "fallen log";
            if (impactSpeed > 11.5) {
              this.snapLine(`Crashed into ${logLabel}!`);
              return true;
            }
            if (impactSpeed > 3.2) {
              this.inflictTear(pt.x < this.kitePos.x ? "left" : "right", 0.15);
              this.inflictSparDamage(0.1);
              this.callbacks.onToast?.(`Clipped ${logLabel}! Sail & spar scuffed`, "warn");
            } else {
              this.callbacks.onToast?.(`Bounced off ${logLabel}!`, "warn");
            }
          }
          this.updateKiteQuaternion(dt);
          break;
        }
      }
      if (this.levelId === "summit") {
        const spHit = sampleSignpostCollision(pt, 0.26);
        if (spHit.clearance < minObsClearance) {
          minObsClearance = spHit.clearance;
          nearestObsKey = `signpost_${spHit.id}`;
        }
        if (spHit.hit) {
          this.kitePos.addScaledVector(spHit.normal, spHit.penetration + 0.14);
          this.enforceAllTetherConstraints();
          const vn = this.kiteVelocity.dot(spHit.normal);
          if (vn < 0) this.kiteVelocity.addScaledVector(spHit.normal, -1.38 * vn);
          const impactSpeed = Math.max(0, -vn);
          this.airspeed = Math.max(2.2, this.airspeed * 0.56);
          this.deflectHeadingFromVelocity();
          if (this.impactCooldown <= 0) {
            this.impactCooldown = 0.85;
            this.callbacks.onImpact?.(impactSpeed);
            if (impactSpeed > 11.5) {
              this.snapLine("Slammed into trail signpost!");
              return true;
            }
            if (impactSpeed > 3.2) {
              this.inflictTear(pt.x < this.kitePos.x ? "left" : "right", 0.14);
              this.inflictSparDamage(0.1);
              this.callbacks.onToast?.("Hit Trail Signpost! Sail & spar scuffed", "warn");
            } else {
              this.callbacks.onToast?.("Deflected off trail signpost!", "warn");
            }
          }
          this.updateKiteQuaternion(dt);
          break;
        }
      }
      if (this.levelId === "beach") {
        const twHit = sampleLifeguardTowerCollision(pt, 0.28);
        if (twHit.clearance < minObsClearance) {
          minObsClearance = twHit.clearance;
          nearestObsKey = `tower_${twHit.id}`;
        }
        if (twHit.hit) {
          this.kitePos.addScaledVector(twHit.normal, twHit.penetration + 0.16);
          this.enforceAllTetherConstraints();
          const vn = this.kiteVelocity.dot(twHit.normal);
          if (vn < 0) this.kiteVelocity.addScaledVector(twHit.normal, -1.42 * vn);
          const impactSpeed = Math.max(0, -vn);
          this.airspeed = Math.max(2.2, this.airspeed * 0.52);
          this.deflectHeadingFromVelocity();
          if (this.impactCooldown <= 0) {
            this.impactCooldown = 0.85;
            this.callbacks.onImpact?.(impactSpeed);
            if (impactSpeed > 11.2) {
              this.snapLine("Crashed into lifeguard tower!");
              return true;
            }
            if (impactSpeed > 3) {
              this.inflictTear(pt.x < this.kitePos.x ? "left" : "right", 0.18);
              this.inflictSparDamage(Math.min(0.2, 0.08 + impactSpeed * 0.014));
              this.callbacks.onToast?.("Lifeguard Tower Impact! Sail & spar damaged", "warn");
            } else {
              this.callbacks.onToast?.("Bounced off lifeguard tower!", "warn");
            }
          }
          this.updateKiteQuaternion(dt);
          break;
        }
      }
    }
    const handL = this.getHandleAnchorWorld("left");
    const handR = this.getHandleAnchorWorld("right");
    const bridleL = this.getBridleAnchorWorld("left");
    const bridleR = this.getBridleAnchorWorld("right");
    const sagDrop = this.slackAmount * 1.1 + this.lineWeightSag * 1.35;
    if (this.updateSingleLineSnag("left", this.leftSnag, handL, bridleL, this.prevHandL, this.prevBridleL, sagDrop, dt)) {
      this.prevHandL.copy(handL);
      this.prevHandR.copy(handR);
      this.prevBridleL.copy(bridleL);
      this.prevBridleR.copy(bridleR);
      this.hasPrevLinePts = true;
      return true;
    }
    if (this.updateSingleLineSnag("right", this.rightSnag, handR, bridleR, this.prevHandR, this.prevBridleR, sagDrop, dt)) {
      this.prevHandL.copy(handL);
      this.prevHandR.copy(handR);
      this.prevBridleL.copy(bridleL);
      this.prevBridleR.copy(bridleR);
      this.hasPrevLinePts = true;
      return true;
    }
    if (this.airspeed > 3.2) {
      const gPt = new THREE2.Vector3();
      for (const [side, h, b] of [
        ["left", handL, bridleL],
        ["right", handR, bridleR]
      ]) {
        for (let i = 2; i <= 10; i += 2) {
          const t = i / 12;
          gPt.lerpVectors(h, b, t);
          gPt.y -= Math.sin(t * Math.PI) * sagDrop;
          if (gPt.y <= getTerrainHeight(gPt.x, gPt.z) + 0.08) {
            this.inflictLineWear(side, 0.016 * dt);
            break;
          }
        }
      }
    }
    this.lineSnagged = this.leftSnag.active || this.rightSnag.active;
    this.prevHandL.copy(handL);
    this.prevHandR.copy(handR);
    this.prevBridleL.copy(bridleL);
    this.prevBridleR.copy(bridleR);
    this.hasPrevLinePts = true;
    if (this.kiteStatus === "flying" && minObsClearance > 0.15 && minObsClearance < 2.35 && this.airspeed > 6.2 && nearestObsKey) {
      if (!this.skimCooldowns.has(nearestObsKey)) {
        this.skimTimer += dt;
        if (this.skimTimer >= 0.18) {
          this.skimTimer = 0;
          this.skimCooldowns.set(nearestObsKey, 4);
          this.awardTrick("Proximity Skim", 175, "Power");
        }
      }
    } else {
      this.skimTimer = Math.max(0, this.skimTimer - dt * 2);
    }
    if (this.relaunchGraceTimer > 0 && this.kiteVelocity.y > 0.4) {
      return false;
    }
    if (this.levelId === "beach") {
      for (const offset of sampleOffsets) {
        const pt = offset.clone().applyQuaternion(this.kiteQuat).add(this.kitePos);
        if (isOverBeachWater(pt.x, pt.z) && pt.y <= BEACH_WATER_Y + 0.16) {
          const sinkRate = Math.max(0, -this.kiteVelocity.y);
          const impactSpeed = Math.max(sinkRate, this.airspeed * 0.85);
          this.executeWaterCrash(pt, impactSpeed);
          return true;
        }
      }
    }
    let minGroundPen = 0;
    let groundHitPt = this.kitePos;
    for (const offset of sampleOffsets) {
      const pt = offset.clone().applyQuaternion(this.kiteQuat).add(this.kitePos);
      const gy = getTerrainHeight(pt.x, pt.z) + 0.08;
      const pen = gy - pt.y;
      if (pen > minGroundPen) {
        minGroundPen = pen;
        groundHitPt = pt;
      }
    }
    if (minGroundPen > 0) {
      const sinkRate = Math.max(0, -this.kiteVelocity.y);
      const impactSpeed = Math.max(sinkRate, this.airspeed * 0.85);
      if (this.evaluateLandingEnvelope(sinkRate)) {
        this.executeCleanLanding(groundHitPt);
        return true;
      }
      this.executeGroundCrash(groundHitPt, sinkRate, impactSpeed);
      return true;
    }
    return false;
  }
  executeWaterCrash(hitPt, impactSpeed) {
    this.comboCount = 0;
    this.comboMultiplier = 1;
    this.comboTimer = 0;
    this.crashesCount += 1;
    this.landingReady = false;
    this.kitePos.y = BEACH_WATER_Y + 0.16;
    this.kiteVelocity.set(0, 0, 0);
    this.airspeed = 0;
    this.sinkRateMs = 0;
    this.slackAmount = 0.78;
    this.flatSpinVel = 0;
    this.pitchTipVel = 0;
    this.axelState = "none";
    this.turtleState = "none";
    this.turtleAssistTimer = 0;
    this.turtleRecoverTimer = 0;
    this.turtleAge = 0;
    this.fadeAssistTimer = 0;
    this.fadeAge = 0;
    this.lazySusanActive = false;
    this.pitchTipRad = 0.92;
    this.headingPsi = THREE2.MathUtils.clamp(this.headingPsi, -1.2, 1.2);
    this.callbacks.onWaterSplash?.(new THREE2.Vector3(hitPt.x, BEACH_WATER_Y + 0.1, hitPt.z));
    if (impactSpeed > 6) {
      this.inflictSparDamage(Math.min(0.16, (impactSpeed - 6) * 0.015));
    }
    this.kiteStatus = "crashed";
    this.crashAttitude = "tumbled";
    this.landedTime = 0;
    this.relaunchHoldTimer = 0;
    this.tensionN = 2.4;
    this.leftTensionN = 1.2;
    this.rightTensionN = 1.2;
    this.tensionRatio = this.tensionN / Math.max(12, this.effectiveMaxTensionN);
    const kts = (impactSpeed * MS_TO_KTS).toFixed(0);
    this.statusReason = `Splashed into Ocean (${kts} kt) \u2014 Hold [A or D] to right, [T] Drone, or [R] Reset`;
    this.updateKiteQuaternion(0);
    if (this.gameMode === "progressive" && this.progressiveStatus === "active") {
      this.failProgressiveStage(`Kite splashed into the ocean (${kts} kt)!`);
      return;
    }
    this.callbacks.onToast?.("Splashdown! Kite crashed into the ocean \u2014 [T] Drone or [R] Reset", "warn");
  }
  executeGroundCrash(hitPt, sinkRate, impactSpeed) {
    const groundY = getTerrainHeight(this.kitePos.x, this.kitePos.z);
    const absHeading = Math.abs(this.headingPsi);
    let crashType = "tumbled";
    let crashLabel = "Hard Power-Zone Impact";
    if (absHeading > 1.35) {
      crashType = "nose-down";
      crashLabel = "Nose-Dive Crash";
    } else if (absHeading >= 0.55) {
      crashType = "wingtip";
      crashLabel = "Wingtip Slam";
    } else if (this.windowAngleDeg <= 45) {
      crashType = "tumbled";
      crashLabel = "Power-Zone Crash";
    }
    this.comboCount = 0;
    this.comboMultiplier = 1;
    this.comboTimer = 0;
    this.crashesCount += 1;
    this.landingReady = false;
    this.kitePos.y = groundY + 0.34;
    this.kiteVelocity.set(0, 0, 0);
    this.airspeed = 0;
    this.sinkRateMs = 0;
    this.slackAmount = 0.72;
    this.flatSpinVel = 0;
    this.pitchTipVel = 0;
    this.axelState = "none";
    this.turtleState = "none";
    this.turtleAssistTimer = 0;
    this.turtleRecoverTimer = 0;
    this.turtleAge = 0;
    this.fadeAssistTimer = 0;
    this.fadeAge = 0;
    this.lazySusanActive = false;
    if (crashType === "nose-down") {
      this.headingPsi = this.headingPsi >= 0 ? Math.PI * 0.92 : -Math.PI * 0.92;
      this.pitchTipRad = 0.78;
    } else if (crashType === "wingtip") {
      this.headingPsi = Math.sign(this.headingPsi || 1) * 1.15;
      this.pitchTipRad = 0.42;
    } else {
      this.pitchTipRad = 0.95;
    }
    this.callbacks.onImpact?.(impactSpeed);
    if (impactSpeed > 4.2) {
      const tearAmt = Math.min(0.35, 0.1 + (impactSpeed - 4.2) * 0.03);
      this.inflictTear(hitPt.x < this.kitePos.x ? "left" : "right", tearAmt);
      this.inflictSparDamage(Math.min(0.28, 0.08 + (impactSpeed - 4.2) * 0.022));
    }
    if (impactSpeed > 15.5 || sinkRate > 12.5) {
      this.snapLine(`${crashLabel} at ${impactSpeed.toFixed(1)} m/s destroyed the carbon frame!`);
      return;
    }
    if (this.leftTear + this.rightTear >= 1.65 || this.sparHealth <= 0.08) {
      this.snapLine("Kite frame & sail shredded from repeated impacts!");
      return;
    }
    this.kiteStatus = "crashed";
    this.crashAttitude = crashType;
    this.landedTime = 0;
    this.relaunchHoldTimer = 0;
    this.tensionN = 2;
    this.leftTensionN = 1;
    this.rightTensionN = 1;
    this.tensionRatio = this.tensionN / Math.max(12, this.effectiveMaxTensionN);
    const kts = (impactSpeed * MS_TO_KTS).toFixed(0);
    this.statusReason = `${crashLabel} (${impactSpeed.toFixed(1)} m/s / ${kts} kt) \u2014 Hold [A or D] to roll upright, [T] Drone, or [R] Reset`;
    this.updateKiteQuaternion(0);
    if (this.gameMode === "progressive" && this.progressiveStatus === "active") {
      this.failProgressiveStage(`${crashLabel} (${impactSpeed.toFixed(1)} m/s)! Keep the kite clean to clear the stage.`);
      return;
    }
    this.callbacks.onToast?.(`${crashLabel}! Roll [A or D], [T] Drone, or [R] Reset`, "warn");
  }
  enforceGroundedTetherDrag(minHeightAboveGround) {
    const rVec = new THREE2.Vector3().subVectors(this.kitePos, this.hands);
    const dist = rVec.length();
    if (dist > this.lineLengthM && dist > 0.1) {
      rVec.multiplyScalar(this.lineLengthM / dist);
      this.kitePos.copy(this.hands).add(rVec);
      const obsHit = sampleAnyObstacleCollision(this.kitePos, 0.55);
      if (obsHit.hit) {
        this.kitePos.addScaledVector(obsHit.normal, obsHit.penetration + 0.08);
      }
      const gy = getTerrainHeight(this.kitePos.x, this.kitePos.z);
      this.kitePos.y = Math.max(gy + minHeightAboveGround, Math.min(this.kitePos.y, gy + 1.2));
    }
  }
  stepCrashedState(dt) {
    this.landedTime += dt;
    this.airspeed = 0;
    this.sinkRateMs = 0;
    this.tensionN = THREE2.MathUtils.lerp(this.tensionN, 2.2, Math.min(1, dt * 6));
    this.leftTensionN = this.tensionN * 0.5;
    this.rightTensionN = this.tensionN * 0.5;
    this.tensionRatio = this.tensionN / Math.max(12, this.effectiveMaxTensionN);
    this.enforceGroundedTetherDrag(0.34);
    this.actualDistM = this.kitePos.distanceTo(this.hands);
    const groundY = Math.max(
      getTerrainHeight(this.kitePos.x, this.kitePos.z),
      this.levelId === "beach" ? BEACH_WATER_Y - 0.16 : -999
    );
    this.kitePos.y = Math.max(this.kitePos.y, groundY + 0.34);
    const rawSteer = this.applyDeadzone(this.input.steer) * this.settings.steerSensitivity;
    if (Math.abs(rawSteer) > 0.22) {
      const rollStep = Math.abs(rawSteer) * 2.15 * dt;
      if (Math.abs(this.headingPsi) <= rollStep) {
        this.headingPsi = 0;
      } else {
        this.headingPsi -= Math.sign(this.headingPsi) * rollStep;
      }
      this.pitchTipRad = THREE2.MathUtils.lerp(this.pitchTipRad, -0.1, Math.min(1, dt * 3.8));
      this.tensionN = THREE2.MathUtils.lerp(this.tensionN, 9.5, Math.min(1, dt * 8));
      const rightShare = rawSteer > 0 ? 0.78 : 0.22;
      this.rightTensionN = this.tensionN * rightShare;
      this.leftTensionN = this.tensionN * (1 - rightShare);
      const rollHint = this.settings.controlScheme === "dualsense" ? "[L2 / R2]" : this.settings.controlScheme === "symmetric" ? "[S or ;]" : this.settings.controlScheme === "mouse" ? "[Move Mouse L/R]" : "[A or D]";
      this.statusReason = `Rolling onto wingtip... keep pulling ${rollHint} to right kite`;
      if (Math.abs(this.headingPsi) < 0.42 && Math.abs(this.pitchTipRad) < 0.42) {
        this.kiteStatus = "landed";
        this.crashAttitude = "none";
        this.headingPsi = 0;
        this.pitchTipRad = -0.1;
        this.landedTime = 0.36;
        this.relaunchHoldTimer = 0;
        this.kitePos.y = groundY + 0.48;
        const backKey = this.settings.controlScheme === "dualsense" ? "[L-Stick \u2193] or [\u2715 / R1]" : this.settings.controlScheme === "symmetric" ? "[X / . / \u2193] or [Space]" : this.settings.controlScheme === "mouse" ? "[S / \u2193] or [Wheel \u2191 / Left-Click]" : "[S] or [Space]";
        this.statusReason = `Righted on Wingtips \u2014 Walk Back ${backKey} to launch`;
        this.callbacks.onToast?.(`Kite Righted! Walk Back ${backKey} to launch`, "info");
      }
    }
    this.updateKiteQuaternion(dt);
  }
  executeCleanLanding(hitPt) {
    const groundY = getTerrainHeight(this.kitePos.x, this.kitePos.z);
    const isEdge = this.windowAngleDeg > 74;
    const isPancake = this.pitchTipRad > 0.75;
    const isTwoPoint = Math.abs(this.headingPsi) < 0.55 && Math.abs(this.pitchTipRad) < 0.55;
    let style = "Stall Landing";
    let bonus = 300;
    if (isTwoPoint && isEdge) {
      style = "Edge Two-Point Landing";
      bonus = 450;
    } else if (isEdge) {
      style = "Edge-Window Landing";
      bonus = 380;
    } else if (isPancake) {
      style = "Pancake Landing";
      bonus = 360;
    } else if (isTwoPoint) {
      style = "Two-Point Stall Landing";
      bonus = 400;
    }
    this.kiteStatus = "landed";
    this.crashAttitude = "none";
    this.landedTime = 0;
    this.landedFlat = isPancake;
    this.relaunchHoldTimer = 0;
    this.airspeed = 0;
    this.sinkRateMs = 0;
    this.kiteVelocity.set(0, 0, 0);
    this.slackAmount = 0.65;
    this.tensionN = 2.5;
    this.leftTensionN = 1.25;
    this.rightTensionN = 1.25;
    this.tensionRatio = 2.5 / LINE_SPECS[this.lineWeight].maxTensionN;
    this.landingReady = false;
    this.landingsCount += 1;
    this.kitePos.y = groundY + (isPancake ? 0.22 : 0.48);
    if (isPancake) {
      this.pitchTipRad = 1.38;
    } else {
      this.pitchTipRad = -0.12;
      this.headingPsi = THREE2.MathUtils.clamp(this.headingPsi, -0.35, 0.35);
    }
    this.flatSpinVel = 0;
    this.pitchTipVel = 0;
    const backKey = this.settings.controlScheme === "dualsense" ? "[L-Stick \u2193] or [\u2715 / R1]" : this.settings.controlScheme === "symmetric" ? "[X / . / \u2193] or [Space]" : this.settings.controlScheme === "mouse" ? "[S / \u2193] or [Wheel \u2191 / Left-Click]" : "[S] or [Space]";
    this.statusReason = `${style} \u2014 Walk Back ${backKey} to launch \u2022 [R / Options] Reset`;
    this.awardTrick(style, bonus, "Precision");
    this.callbacks.onLanding?.(style, bonus);
    this.updateKiteQuaternion(0);
    void hitPt;
  }
  executeGroundRelaunch() {
    const anyObs = sampleAnyObstacleCollision(this.kitePos, 1.45);
    if (anyObs.hit) {
      this.kitePos.addScaledVector(anyObs.normal, anyObs.penetration + 1.2);
    }
    const treeCheck = sampleTreeCollision(this.kitePos, 1.45);
    if (treeCheck.hit) {
      this.kitePos.addScaledVector(treeCheck.normal, treeCheck.penetration + 1.2);
    }
    const boulderCheck = sampleBoulderCollision(this.kitePos, 1.45);
    if (boulderCheck.hit) {
      this.kitePos.addScaledVector(boulderCheck.normal, boulderCheck.penetration + 1.1);
    }
    const cliffCheck = sampleCliffCollision(this.kitePos, 1.45);
    if (cliffCheck.hit) {
      this.kitePos.addScaledVector(cliffCheck.normal, cliffCheck.penetration + 1.2);
    }
    const groundY = Math.max(
      getTerrainHeight(this.kitePos.x, this.kitePos.z),
      this.levelId === "beach" ? BEACH_WATER_Y : -999
    );
    const gNormal = getTerrainNormal(this.kitePos.x, this.kitePos.z);
    this.kitePos.y = Math.max(this.kitePos.y + 0.95, groundY + 1.15);
    this.kitePos.addScaledVector(gNormal, 0.35);
    const rVec = new THREE2.Vector3().subVectors(this.kitePos, this.hands);
    const windDir = this.windVector.clone().normalize();
    if (rVec.length() > 0.1 && rVec.clone().normalize().dot(windDir) < 0.3) {
      this.kitePos.x *= 0.72;
      this.kitePos.z = Math.min(this.kitePos.z, this.hands.z - 5.5);
    }
    const rFinal = new THREE2.Vector3().subVectors(this.kitePos, this.hands);
    if (rFinal.length() > this.lineLengthM) {
      rFinal.normalize().multiplyScalar(this.lineLengthM);
      this.kitePos.copy(this.hands).add(rFinal);
    }
    this.kiteStatus = "flying";
    this.crashAttitude = "none";
    this.statusReason = "Launched cleanly into the breeze!";
    this.slackAmount = 0;
    this.pitchTipRad = 0;
    this.flatSpinRad = 0;
    this.flatSpinVel = 0;
    this.pitchTipVel = 0;
    this.headingPsi = 0;
    this.bridlePitchDeg = Math.min(this.bridlePitchDeg, 26);
    this.aoaDeg = this.bridlePitchDeg;
    this.airspeed = 9.2;
    this.sinkRateMs = 0;
    this.relaunchGraceTimer = 0.55;
    this.kiteVelocity.set(0, 5.8, -3.2);
    this.resetTrickTrackers();
    this.callbacks.onToast?.("Clean Launch!", "info");
  }
  stepLandedState(dt) {
    this.landedTime += dt;
    this.airspeed = 0;
    this.sinkRateMs = 0;
    this.enforceGroundedTetherDrag(this.landedFlat ? 0.22 : 0.48);
    this.actualDistM = this.kitePos.distanceTo(this.hands);
    this.tensionN = THREE2.MathUtils.lerp(this.tensionN, 3.2, Math.min(1, dt * 6));
    this.leftTensionN = this.tensionN * 0.5;
    this.rightTensionN = this.tensionN * 0.5;
    this.tensionRatio = this.tensionN / LINE_SPECS[this.lineWeight].maxTensionN;
    const moveSign = this.settings.invertPitch ? -1 : 1;
    const rawFwd = this.applyDeadzone(this.input.moveForward) * moveSign;
    const gainingGround = rawFwd < -0.25 || this.pilotVel.z > 0.6;
    const wantsLaunch = gainingGround || this.input.pullFlare;
    if (this.landedTime > 0.25 && wantsLaunch) {
      this.relaunchHoldTimer += dt;
      if (this.relaunchHoldTimer >= 0.12) {
        this.executeGroundRelaunch();
      }
    } else {
      this.relaunchHoldTimer = 0;
    }
    this.updateKiteQuaternion(dt);
  }
  detectTricks(dt, dPsi, dFlatSpin, windAlignment, altitude) {
    if (this.airspeed >= 8.2 && this.kiteStatus === "flying") {
      this.recentHighAirspeed = this.airspeed;
      this.recentHighAirspeedTimer = 1;
    } else if (this.recentHighAirspeedTimer > 0) {
      this.recentHighAirspeedTimer -= dt;
      if (this.snapStallCooldown <= 0 && this.snapStallHoldTimer <= 0 && this.axelState === "none" && this.turtleState === "none" && this.fadeAssistTimer <= 0 && !this.lazySusanActive && this.airspeed <= 4.3 && this.recentHighAirspeed >= 8.2 && windAlignment > 0.34 && altitude > 1.8 && (this.input.pullFlare || this.slackAmount > 0.2 || this.kiteStatus === "stalled")) {
        this.snapStallCooldown = 3.6;
        this.snapStallHoldTimer = 1.45;
        this.recentHighAirspeedTimer = 0;
        this.airspeed = Math.min(this.airspeed, 2);
        this.slackAmount = Math.max(this.slackAmount, 0.45);
        this.pitchTipRad = THREE2.MathUtils.lerp(this.pitchTipRad, 0.05, 0.85);
        this.pitchTipVel = 0;
        this.flatSpinVel = 0;
        this.flatSpinRad *= 0.2;
        this.awardTrick("Snap Stall", 95, "Precision");
      }
    }
    if (this.edgeStallCooldown <= 0 && this.windZone === "Window Edge" && this.windowAngleDeg > 74 && this.airspeed < 4.8 && altitude > 1.8 && Math.abs(this.headingPsi) < 0.7) {
      this.edgeStallTimer += dt;
      if (this.edgeStallTimer >= 1.1) {
        this.edgeStallTimer = 0;
        this.edgeStallCooldown = 6.5;
        this.awardTrick("Edge Stall", 120, "Precision");
      }
    } else {
      this.edgeStallTimer = Math.max(0, this.edgeStallTimer - dt * 1.5);
    }
    if (this.groundPassCooldown <= 0 && altitude >= 0.7 && altitude <= 2.9 && this.airspeed > 6.5 && Math.abs(Math.sin(this.headingPsi)) > 0.62) {
      this.groundPassTimer += dt;
      if (this.groundPassTimer >= 0.85) {
        this.groundPassTimer = 0;
        this.groundPassCooldown = 5.5;
        this.awardTrick("Ground Pass", 165, "Precision");
      }
    } else {
      this.groundPassTimer = Math.max(0, this.groundPassTimer - dt * 2);
    }
    void dFlatSpin;
    const inTurtle = this.turtleState === "active" && !this.lazySusanActive;
    if (inTurtle && altitude > 1.5) {
      this.turtleHoldTimer += dt;
      if (this.turtleHoldTimer >= 2 && !this.turtleAwarded && this.turtleCooldown <= 0) {
        this.turtleAwarded = true;
        this.turtleCooldown = 2.4;
        this.awardTrick("Turtle", 140, "Freestyle");
      }
    } else if (this.turtleState === "none") {
      this.turtleHoldTimer = 0;
      this.turtleAwarded = false;
    }
    if (this.fadeAssistTimer > 0 && this.pitchTipRad <= -2.4 && altitude > 1.5) {
      this.fadeHoldTimer += dt;
      if (this.fadeHoldTimer >= 2 && !this.fadeAwarded && this.fadeCooldown <= 0) {
        this.fadeAwarded = true;
        this.fadeCooldown = 2.4;
        this.awardTrick("Fade", 210, "Freestyle");
      }
    } else if (this.fadeAssistTimer <= 0 && this.pitchTipRad > -1.9) {
      this.fadeHoldTimer = 0;
      this.fadeAwarded = false;
    }
    if (this.powerDiveCooldown <= 0 && this.windowAngleDeg < 46 && this.airspeed > 13 && this.tensionRatio > 0.5 && Math.cos(this.headingPsi) < -0.2) {
      this.powerDiveTimer += dt;
      if (this.powerDiveTimer >= 0.7) {
        this.powerDiveTimer = 0;
        this.powerDiveCooldown = 5.8;
        this.awardTrick("Power Dive", 185, "Power");
      }
    } else {
      this.powerDiveTimer = Math.max(0, this.powerDiveTimer - dt * 1.5);
    }
    if (this.axelState === "none" && this.turtleState === "none" && !this.lazySusanActive && Math.abs(this.smoothedSteer) > 0.2) {
      this.loopAccum += dPsi;
      if (Math.abs(this.loopAccum) >= Math.PI * 2) {
        const dir = Math.sign(this.loopAccum);
        this.loopAccum = 0;
        this.loopsCount += 1;
        this.score += 85;
        if (this.fig8Cooldown <= 0 && this.fig8Dir !== 0 && this.fig8Dir !== dir && this.fig8Timer > 0 && this.fig8CenterCrossed) {
          this.fig8Cooldown = 3;
          this.awardTrick("Figure-8", 200, "Precision");
          this.fig8Dir = dir;
          this.fig8TurnAccum = 0;
          this.fig8Timer = 4.5;
          this.fig8CenterCrossed = false;
        } else {
          this.fig8Dir = dir;
          this.fig8TurnAccum = 0;
          this.fig8Timer = 4.5;
          this.fig8CenterCrossed = false;
        }
      }
      if (this.fig8Timer > 0) {
        this.fig8TurnAccum += dPsi;
        if (Math.abs(this.kitePos.x - this.hands.x) < 4.5) {
          this.fig8CenterCrossed = true;
        }
        if (this.fig8Cooldown <= 0 && this.fig8Dir !== 0 && this.fig8CenterCrossed && Math.sign(dPsi) === -this.fig8Dir && Math.abs(this.fig8TurnAccum) > Math.PI * 1.15) {
          this.fig8Cooldown = 3;
          this.awardTrick("Figure-8", 200, "Precision");
          this.fig8Dir = -this.fig8Dir;
          this.fig8TurnAccum = 0;
          this.fig8CenterCrossed = false;
          this.fig8Timer = 4.2;
        }
      } else if (Math.abs(dPsi) > 5e-3) {
        this.fig8TurnAccum += dPsi;
        if (Math.abs(this.fig8TurnAccum) > Math.PI * 0.9) {
          this.fig8Dir = Math.sign(this.fig8TurnAccum);
          this.fig8Timer = 4.5;
          this.fig8TurnAccum = 0;
          this.fig8CenterCrossed = false;
        }
      }
    } else {
      this.loopAccum *= Math.exp(-1.6 * dt);
    }
    if (this.fig8Timer > 0) {
      this.fig8Timer = Math.max(0, this.fig8Timer - dt);
      if (Math.abs(this.kitePos.x - this.hands.x) < 4.5) this.fig8CenterCrossed = true;
    }
  }
  stepIdleDemo(dt) {
    this.pilotPos.set(...getPilotStart());
    this.syncHandsFromPilot();
    const demoDist = LINE_LENGTH_SPECS[this.lineLengthId].meters;
    const az = Math.sin(this.simTime * 0.45) * 0.28;
    const el = 0.3 + Math.cos(this.simTime * 0.65) * 0.08;
    const pos = this.sphereToWorld(az, el, demoDist);
    this.kitePos.set(pos[0], pos[1], pos[2]);
    this.lineLengthM = demoDist;
    this.actualDistM = demoDist;
    this.headingPsi = Math.cos(this.simTime * 0.45) * 0.38;
    this.tensionN = 32 + Math.sin(this.simTime * 1.4) * 6;
    this.tensionRatio = this.tensionN / LINE_SPECS[this.lineWeight].maxTensionN;
    this.updateKiteQuaternion(dt);
  }
  stepRescueDrone(dt) {
    this.droneProgress += dt / 2.4;
    const start = new THREE2.Vector3(this.hands.x + 1.4, this.hands.y + 0.5, this.hands.z - 1.5);
    const target = this.rescueTargetPos.clone().add(new THREE2.Vector3(0, 1.3, 0.9));
    if (this.droneProgress < 0.42) {
      const t = this.droneProgress / 0.42;
      const smooth = t * t * (3 - 2 * t);
      this.dronePos.lerpVectors(start, target, smooth);
      this.dronePos.y += Math.sin(t * Math.PI) * 2.5;
      this.statusReason = "Rescue drone flying to kite...";
    } else if (this.droneProgress < 0.82) {
      const t = (this.droneProgress - 0.42) / 0.4;
      const angle = t * Math.PI * 3;
      this.dronePos.set(
        target.x + Math.cos(angle) * 0.85,
        target.y + Math.sin(t * Math.PI * 4) * 0.25,
        target.z + Math.sin(angle) * 0.85
      );
      this.statusReason = "Untangling bridle, patching sail & re-rigging lines...";
      if (t > 0.62 && !this.rescueSnipFired) {
        this.rescueSnipFired = true;
        this.callbacks.onRescueComplete?.();
        const relaunchPos = this.sphereToWorld(0, 0.32, this.lineLengthM);
        this.kitePos.set(relaunchPos[0], relaunchPos[1], relaunchPos[2]);
        for (let clrIter = 0; clrIter < 4; clrIter++) {
          const obsHit = sampleAnyObstacleCollision(this.kitePos, 1.5);
          if (obsHit.hit) {
            this.kitePos.addScaledVector(obsHit.normal, obsHit.penetration + 0.8);
          }
          const minGy = getTerrainHeight(this.kitePos.x, this.kitePos.z) + 2.8;
          if (this.kitePos.y < minGy) {
            this.kitePos.y = minGy;
          }
          const rCheck = new THREE2.Vector3().subVectors(this.kitePos, this.hands);
          if (rCheck.length() > this.lineLengthM) {
            rCheck.normalize().multiplyScalar(this.lineLengthM);
            this.kitePos.copy(this.hands).add(rCheck);
          }
          if (!obsHit.hit) break;
        }
        this.actualDistM = this.kitePos.distanceTo(this.hands);
        this.kiteStatus = "flying";
        this.crashAttitude = "none";
        this.headingPsi = 0;
        this.pitchTipRad = 0;
        this.flatSpinRad = 0;
        this.flatSpinVel = 0;
        this.pitchTipVel = 0;
        this.axelState = "none";
        this.turtleState = "none";
        this.turtleAssistTimer = 0;
        this.turtleRecoverTimer = 0;
        this.turtleAge = 0;
        this.fadeAssistTimer = 0;
        this.fadeAge = 0;
        this.lazySusanActive = false;
        this.slackAmount = 0;
        this.cumulativeTwistRad = 0;
        this.lineTwistTurns = 0;
        this.wrapCount = 0;
        this.wrapWarnShown = 0;
        this.clearLineSnags();
        this.lineWearWarnShown = 0;
        this.overTensionTimer = 0;
        this.leftTear = 0;
        this.rightTear = 0;
        this.sparHealth = 1;
        this.leftLineHealth = 1;
        this.rightLineHealth = 1;
        this.effectiveMaxTensionN = LINE_SPECS[this.lineWeight].maxTensionN;
        this.airspeed = 9;
        this.relaunchGraceTimer = 0.75;
        this.kiteVelocity.set(0, 3.2, -1.5);
        this.statusReason = "Drone Recovery Complete \u2014 Sail & Lines Restored!";
        this.callbacks.onToast?.("Drone Recovery Complete! Kite & lines restored", "info");
      }
    } else if (this.droneProgress < 1) {
      const t = (this.droneProgress - 0.82) / 0.18;
      this.dronePos.lerpVectors(target, start, t);
    } else {
      this.droneActive = false;
      this.droneProgress = 0;
    }
  }
  updateWindField(t) {
    if (this.gameMode === "progressive") {
      const stage = PROGRESSIVE_STAGES[this.progressiveStageIndex];
      const minMs = stage.windMinMph / MS_TO_MPH;
      const maxMs = stage.windMaxMph / MS_TO_MPH;
      const midMs = (minMs + maxMs) * 0.5;
      const halfSpan = (maxMs - minMs) * 0.5;
      if (stage.stageNumber === 1) {
        const wave = Math.sin(t * 0.24) * 0.65 + Math.sin(t * 0.52) * 0.35;
        this.windSpeed = THREE2.MathUtils.clamp(midMs + wave * halfSpan, minMs, maxMs);
        this.windAzimuthDeg = Math.sin(t * 0.12) * 3;
        const azRad3 = THREE2.MathUtils.degToRad(this.windAzimuthDeg);
        this.windVector.set(
          Math.sin(azRad3) * this.windSpeed,
          0.38 + Math.sin(t * 0.38) * 0.08,
          -Math.cos(azRad3) * this.windSpeed
        );
        this.windLabel = `Stage 1 \u2022 Light (${(this.windSpeed * MS_TO_MPH).toFixed(1)} mph)`;
        return;
      }
      if (stage.stageNumber === 2) {
        const launchRamp3 = this.screen === "playing" ? Math.min(1, this.flightTimeSec / 4) : 0.45;
        const baseWave2 = Math.sin(t * 0.21) * 0.48 + Math.sin(t * 0.53) * 0.24;
        const gustWave2 = Math.max(0, Math.sin(t * 0.37 + 0.4) * Math.sin(t * 0.19 + 0.9)) * 0.85 * launchRamp3;
        this.windSpeed = THREE2.MathUtils.clamp(midMs + (baseWave2 + gustWave2 * 0.72) * halfSpan, minMs, maxMs);
        this.windAzimuthDeg = Math.sin(t * 0.17) * 12 + Math.cos(t * 0.41) * 4;
        const azRad3 = THREE2.MathUtils.degToRad(this.windAzimuthDeg);
        this.windVector.set(
          Math.sin(azRad3) * this.windSpeed,
          0.34 + Math.sin(t * 0.52) * 0.16,
          -Math.cos(azRad3) * this.windSpeed
        );
        this.windLabel = `Stage 2 \u2022 Gusty (${(this.windSpeed * MS_TO_MPH).toFixed(1)} mph)`;
        return;
      }
      const launchRamp2 = this.screen === "playing" ? Math.min(1, this.flightTimeSec / 3.5) : 0.45;
      const baseWave = Math.sin(t * 0.24) * 0.46 + Math.sin(t * 0.58) * 0.26;
      const surgeWave = Math.max(0, Math.sin(t * 0.39 + 0.7)) * 0.82 * launchRamp2;
      this.windSpeed = THREE2.MathUtils.clamp(midMs + (baseWave + surgeWave * 0.78) * halfSpan, minMs, maxMs);
      this.windAzimuthDeg = Math.sin(t * 0.16) * 9.5 + Math.cos(t * 0.38) * 3.5;
      const azRad2 = THREE2.MathUtils.degToRad(this.windAzimuthDeg);
      this.windVector.set(
        Math.sin(azRad2) * this.windSpeed,
        0.42 + Math.sin(t * 0.48) * 0.15,
        -Math.cos(azRad2) * this.windSpeed
      );
      this.windLabel = `Stage 3 \u2022 Heavy (${(this.windSpeed * MS_TO_MPH).toFixed(1)} mph)`;
      return;
    }
    if (this.levelId === "summit") {
      const targetMs = THREE2.MathUtils.clamp(this.settings.practiceWindMph, 5, 25) / MS_TO_MPH;
      const shimmer = Math.sin(t * 0.28) * 0.18;
      this.windSpeed = Math.max(2.1, targetMs + shimmer);
      this.windAzimuthDeg = Math.sin(t * 0.12) * 2.5;
      const azRad2 = THREE2.MathUtils.degToRad(this.windAzimuthDeg);
      this.windVector.set(
        Math.sin(azRad2) * this.windSpeed,
        0.42 + Math.sin(t * 0.4) * 0.08,
        -Math.cos(azRad2) * this.windSpeed
      );
      this.windLabel = `Clean Summit (${Math.round(this.settings.practiceWindMph)} mph)`;
      return;
    }
    if (this.levelId === "beach") {
      const base2 = 7.05 + Math.sin(t * 0.21) * 0.65 + Math.sin(t * 0.53) * 0.3;
      const seaGust = Math.max(0, Math.sin(t * 0.31 + 0.8)) * 0.85;
      this.windSpeed = THREE2.MathUtils.clamp(base2 + seaGust, 6.2, 8.5);
      this.windAzimuthDeg = Math.sin(t * 0.13) * 6.5 + Math.cos(t * 0.32) * 2.2;
      const azRad2 = THREE2.MathUtils.degToRad(this.windAzimuthDeg);
      this.windVector.set(
        Math.sin(azRad2) * this.windSpeed,
        0.38 + Math.sin(t * 0.45) * 0.1,
        -Math.cos(azRad2) * this.windSpeed
      );
      if (this.windSpeed > 7.8) {
        this.windLabel = "Fresh Sea Breeze";
      } else if (this.windSpeed > 6.8) {
        this.windLabel = "Steady Onshore Breeze";
      } else {
        this.windLabel = "Warm Tropical Breeze";
      }
      return;
    }
    const launchRamp = this.screen === "playing" ? Math.min(1, this.flightTimeSec / 6) : 0.4;
    const base = 4.75 + Math.sin(t * 0.17) * 0.58 + Math.sin(t * 0.43) * 0.3;
    const gustWave = Math.max(0, Math.sin(t * 0.29 + 0.3)) * 0.85 * launchRamp;
    this.windSpeed = THREE2.MathUtils.clamp(base + gustWave, 4, 5.95);
    this.windAzimuthDeg = Math.sin(t * 0.14) * 11 + Math.cos(t * 0.37) * 3.2;
    const azRad = THREE2.MathUtils.degToRad(this.windAzimuthDeg);
    this.windVector.set(
      Math.sin(azRad) * this.windSpeed,
      0.32 + Math.sin(t * 0.5) * 0.14,
      -Math.cos(azRad) * this.windSpeed
    );
    if (this.windSpeed > 5.5) {
      this.windLabel = "Brisk Pass Gusts";
    } else if (this.windSpeed > 4.6) {
      this.windLabel = "Moderate Pass Wind";
    } else {
      this.windLabel = "Light Pass Breeze";
    }
  }
  updateBirds(dt) {
    const yOffset = this.levelId === "beach" ? -11.5 : 0;
    for (const b of this.birds) {
      b.phase += b.speed * dt;
      b.flapPhase += dt * (b.speed > 0 ? 7.5 : 6.8);
      const prev = b.position.clone();
      b.position.set(
        b.orbitCenter.x + Math.sin(b.phase) * b.rx,
        b.orbitCenter.y + yOffset + Math.sin(b.phase * 2) * b.ry,
        b.orbitCenter.z + Math.cos(b.phase) * b.rz
      );
      b.velocity.subVectors(b.position, prev).divideScalar(Math.max(1e-3, dt));
    }
  }
  spawnGoldenBird(forceNearKite = false) {
    const slot = this.goldenBirds.find((g) => !g.active);
    if (!slot) return;
    this.goldenBirdIdCounter += 1;
    slot.id = this.goldenBirdIdCounter;
    slot.active = true;
    slot.progress = 0;
    const sizePresets = [0.68, 0.85, 1.05, 1.25, 1.42];
    slot.sizeScale = forceNearKite ? 1.05 : sizePresets[this.goldenBirdIdCounter % sizePresets.length];
    const depthOffsets = [0, -3.2, 2.8, -1.5, 4.2, 0.5];
    const depthOffset = forceNearKite ? 0 : depthOffsets[this.goldenBirdIdCounter % depthOffsets.length];
    slot.depthM = THREE2.MathUtils.clamp(this.lineLengthM + depthOffset, 12.5, 36.5);
    slot.points = Math.round(280 + (1.45 - slot.sizeScale) * 260);
    const dir = this.goldenBirdIdCounter % 2 === 0 ? 1 : -1;
    const startAz = -dir * 0.72;
    const endAz = dir * 0.72;
    const elStart = forceNearKite ? 0.36 : 0.24 + this.goldenBirdIdCounter * 0.17 % 0.38;
    const elEnd = forceNearKite ? 0.42 : 0.24 + (this.goldenBirdIdCounter + 2) * 0.19 % 0.38;
    const pStart = this.sphereToWorld(startAz, elStart, slot.depthM);
    const pEnd = this.sphereToWorld(endAz, elEnd, slot.depthM);
    const minStartY = getTerrainHeight(pStart[0], pStart[2]) + 3.2;
    const minEndY = getTerrainHeight(pEnd[0], pEnd[2]) + 3.2;
    slot.startPos.set(pStart[0], Math.max(pStart[1], minStartY), pStart[2]);
    slot.endPos.set(pEnd[0], Math.max(pEnd[1], minEndY), pEnd[2]);
    slot.position.copy(slot.startPos);
    slot.duration = THREE2.MathUtils.clamp(4.6 + slot.sizeScale * 2, 5.2, 8.2);
    slot.velocity.subVectors(slot.endPos, slot.startPos).divideScalar(slot.duration);
    slot.flapPhase = this.goldenBirdIdCounter * 1.1;
    slot.bobPhase = this.goldenBirdIdCounter * 1.5;
    slot.bobAmp = 0.65 + (1.5 - slot.sizeScale) * 0.45;
  }
  updateGoldenBirds(dt) {
    if (this.screen === "playing" && (this.kiteStatus === "flying" || this.kiteStatus === "stalled")) {
      this.goldenBirdSpawnTimer -= dt;
      const activeCount = this.goldenBirds.filter((g) => g.active).length;
      if (this.goldenBirdSpawnTimer <= 0 && activeCount < 3) {
        this.spawnGoldenBird(false);
        this.goldenBirdSpawnTimer = this.gameMode === "progressive" ? 3.2 + Math.random() * 1.6 : 3.8 + Math.random() * 2;
      }
    }
    const prev = new THREE2.Vector3();
    for (const gb of this.goldenBirds) {
      if (!gb.active) continue;
      gb.progress += dt / Math.max(0.5, gb.duration);
      if (gb.progress >= 1) {
        gb.active = false;
        gb.position.set(0, -100, 0);
        continue;
      }
      prev.copy(gb.position);
      gb.position.lerpVectors(gb.startPos, gb.endPos, gb.progress);
      gb.bobPhase += dt * (2.2 + (1.5 - gb.sizeScale) * 0.8);
      gb.position.y += Math.sin(gb.progress * Math.PI) * 1.4 + Math.sin(gb.bobPhase) * gb.bobAmp * 0.45;
      const minY = getTerrainHeight(gb.position.x, gb.position.z) + 2.2;
      if (gb.position.y < minY) gb.position.y = minY;
      gb.velocity.subVectors(gb.position, prev).divideScalar(Math.max(1e-3, dt));
      gb.flapPhase += dt * (9.2 + (1.4 - gb.sizeScale) * 3);
    }
  }
  getKiteCondition() {
    const sailHealth = Math.max(0, 1 - (this.leftTear + this.rightTear) * 0.5);
    return THREE2.MathUtils.clamp(sailHealth * 0.6 + this.sparHealth * 0.4, 0.05, 1);
  }
  inflictLineWear(side, amount, customToast) {
    if (amount <= 0) return;
    if (side === "left" || side === "both") {
      this.leftLineHealth = Math.max(0.02, this.leftLineHealth - amount);
    }
    if (side === "right" || side === "both") {
      this.rightLineHealth = Math.max(0.02, this.rightLineHealth - amount);
    }
    const minH = Math.min(this.leftLineHealth, this.rightLineHealth);
    this.effectiveMaxTensionN = LINE_SPECS[this.lineWeight].maxTensionN * (0.35 + 0.65 * minH);
    if (customToast) {
      this.callbacks.onToast?.(customToast, "warn");
    } else if (minH < 0.45 && this.lineWearWarnShown < 2) {
      this.lineWearWarnShown = 2;
      this.callbacks.onToast?.(`Lines critically frayed (${Math.round(minH * 100)}%)! Lower tension or Reset [R]`, "warn");
    } else if (minH < 0.72 && this.lineWearWarnShown < 1) {
      this.lineWearWarnShown = 1;
      this.callbacks.onToast?.(`Line wear detected (${Math.round(minH * 100)}%) \u2014 snap limit lowered`, "warn");
    }
  }
  inflictSparDamage(amount) {
    if (amount <= 0) return;
    this.sparHealth = Math.max(0.05, this.sparHealth - amount);
  }
  inflictTear(side, amount) {
    if (side === "left") {
      this.leftTear = Math.min(0.85, this.leftTear + amount);
    } else {
      this.rightTear = Math.min(0.85, this.rightTear + amount);
    }
    this.callbacks.onPanelTear?.(side);
  }
  snapLine(reason) {
    this.kiteStatus = "snapped";
    this.statusReason = reason;
    this.tensionN = 0;
    this.leftTensionN = 0;
    this.rightTensionN = 0;
    this.tensionRatio = 0;
    this.screen = "gameover";
    if (this.gameMode === "progressive" && this.progressiveStatus === "active") {
      this.failProgressiveStage(reason);
    }
    this.callbacks.onLineSnap?.(reason);
  }
  updateKiteQuaternion(dt) {
    const anchor = this.lineSnagged ? this.getEffectiveTetherAnchor() : this.hands;
    const rVec = new THREE2.Vector3().subVectors(this.kitePos, anchor);
    if (rVec.lengthSq() < 1e-4) rVec.set(0, 0, -1);
    rVec.normalize();
    const bellyZ = rVec.clone().negate();
    const worldUp = new THREE2.Vector3(0, 1, 0);
    let eRight = new THREE2.Vector3().crossVectors(rVec, worldUp);
    if (eRight.lengthSq() < 25e-4) {
      eRight.copy(this.lastValidRightAxis);
    } else {
      eRight.normalize();
      this.lastValidRightAxis.copy(eRight);
    }
    const eUp = new THREE2.Vector3().crossVectors(eRight, rVec).normalize();
    const noseY = new THREE2.Vector3().addScaledVector(eUp, Math.cos(this.headingPsi)).addScaledVector(eRight, Math.sin(this.headingPsi)).normalize();
    const pitchTilt = THREE2.MathUtils.degToRad(this.bridlePitchDeg * 0.36);
    const tiltAxis = new THREE2.Vector3().crossVectors(noseY, bellyZ);
    if (tiltAxis.lengthSq() < 1e-6) {
      tiltAxis.copy(eRight);
    } else {
      tiltAxis.normalize();
    }
    const pitchedBelly = bellyZ.clone().applyAxisAngle(tiltAxis, pitchTilt);
    const pitchedNose = new THREE2.Vector3().crossVectors(pitchedBelly, new THREE2.Vector3().crossVectors(noseY, pitchedBelly).normalize()).normalize();
    const rightX = new THREE2.Vector3().crossVectors(pitchedNose, pitchedBelly).normalize();
    const mat = new THREE2.Matrix4().makeBasis(rightX, pitchedNose, pitchedBelly);
    const baseQuat = new THREE2.Quaternion().setFromRotationMatrix(mat);
    if (Math.abs(this.pitchTipRad) > 1e-3 || Math.abs(this.flatSpinRad) > 1e-3) {
      const tipQ = new THREE2.Quaternion().setFromAxisAngle(new THREE2.Vector3(1, 0, 0), this.pitchTipRad);
      const spinQ = new THREE2.Quaternion().setFromAxisAngle(new THREE2.Vector3(0, 0, 1), this.flatSpinRad);
      baseQuat.multiply(tipQ).multiply(spinQ);
    }
    if (dt > 0) {
      const slerpRate = this.axelState === "spinning" || this.lazySusanActive ? 20 : 14;
      this.kiteQuat.slerp(baseQuat, 1 - Math.exp(-slerpRate * dt));
    } else {
      this.kiteQuat.copy(baseQuat);
    }
    void this.landedFlat;
  }
  getTelemetry() {
    const spec = LINE_SPECS[this.lineWeight];
    const pilotSpd = Math.hypot(this.pilotVel.x, this.pilotVel.z);
    const snagSeverity = this.leftSnag.severity === "deep" || this.rightSnag.severity === "deep" ? "deep" : this.leftSnag.severity === "foliage" || this.rightSnag.severity === "foliage" ? "foliage" : "none";
    const primarySnag = this.leftSnag.active && this.leftSnag.severity === "deep" ? this.leftSnag : this.rightSnag.active && this.rightSnag.severity === "deep" ? this.rightSnag : this.leftSnag.active ? this.leftSnag : this.rightSnag.active ? this.rightSnag : null;
    const snagObstacleLabel = primarySnag ? this.getObstacleLabel(primarySnag.obstacleKind, primarySnag.hitPart) : null;
    const snagFreeLengthM = primarySnag ? this.getEffectiveTetherRadius() : this.lineLengthM;
    const snagWrapDeg = primarySnag ? Math.round(
      THREE2.MathUtils.radToDeg(
        Math.max(
          this.leftSnag.active ? Math.abs(this.leftSnag.wrapAngleRad) : 0,
          this.rightSnag.active ? Math.abs(this.rightSnag.wrapAngleRad) : 0
        )
      )
    ) : 0;
    const activeStage = PROGRESSIVE_STAGES[this.progressiveStageIndex];
    return {
      screen: this.screen,
      gameMode: this.gameMode,
      levelId: this.levelId,
      controlScheme: this.settings.controlScheme,
      progressiveStageIndex: this.progressiveStageIndex,
      progressiveHighestUnlocked: this.progressiveHighestUnlocked,
      progressiveTourCompleted: this.progressiveTourCompleted,
      progressiveStatus: this.progressiveStatus,
      stageTargetScore: activeStage.targetScore,
      stageTimeLimitSec: activeStage.timeLimitSec,
      stageTimeRemainingSec: this.stageTimeRemainingSec,
      stageFailHint: this.stageFailHint,
      lineWeightSagFactor: this.lineWeightSag,
      score: Math.floor(this.score),
      bestScore: Math.max(this.bestScore, Math.floor(this.score)),
      flightTimeSec: this.flightTimeSec,
      bestTimeSec: Math.max(this.bestTimeSec, this.flightTimeSec),
      windSpeed: this.windSpeed,
      windSpeedKts: this.windSpeed * MS_TO_KTS,
      windSpeedMph: this.windSpeed * MS_TO_MPH,
      apparentWindSpeed: this.apparentWindSpeed,
      apparentWindMph: this.apparentWindSpeed * MS_TO_MPH,
      windAzimuthDeg: this.windAzimuthDeg,
      windLabel: this.windLabel,
      windZone: this.windZone,
      windAlignment: this.windAlignment,
      windowAngleDeg: this.windowAngleDeg,
      tensionN: this.tensionN,
      leftTensionN: this.leftTensionN,
      rightTensionN: this.rightTensionN,
      maxTensionN: spec.maxTensionN,
      effectiveMaxTensionN: this.effectiveMaxTensionN,
      tensionRatio: this.tensionRatio,
      bridlePitchDeg: this.bridlePitchDeg,
      aoaDeg: this.aoaDeg,
      lineLengthId: this.lineLengthId,
      lineLengthM: this.lineLengthM,
      actualDistM: this.actualDistM,
      slackAmount: this.slackAmount,
      lineTwistTurns: this.lineTwistTurns,
      wrapCount: this.wrapCount,
      lineSnagged: this.lineSnagged,
      leftLineSnagged: this.leftSnag.active,
      rightLineSnagged: this.rightSnag.active,
      snagSeverity,
      snagObstacleLabel,
      snagFreeLengthM,
      snagWrapDeg,
      airspeed: this.airspeed,
      airspeedKts: this.airspeed * MS_TO_KTS,
      sinkRateMs: this.sinkRateMs,
      altitudeM: Math.max(0, this.kitePos.y - getTerrainHeight(this.kitePos.x, this.kitePos.z)),
      leftTear: this.leftTear,
      rightTear: this.rightTear,
      sparHealth: this.sparHealth,
      kiteCondition: this.getKiteCondition(),
      leftLineHealth: this.leftLineHealth,
      rightLineHealth: this.rightLineHealth,
      axelState: this.axelState,
      turtleState: this.turtleState,
      pitchTipRad: this.pitchTipRad,
      flatSpinVel: this.flatSpinVel,
      kiteStatus: this.kiteStatus,
      crashAttitude: this.crashAttitude,
      statusReason: this.statusReason,
      landingReady: this.landingReady,
      inGustTunnelName: this.inGustTunnelName,
      droneProgress: this.droneProgress,
      loopsCount: this.loopsCount,
      gatesCleared: this.gatesCleared,
      goldenBirdsHit: this.goldenBirdsHit,
      activePatternName: this.activePatternName,
      patternClearedCount: this.gates.filter((g) => g.passed).length,
      patternTotalCount: this.gates.length,
      tricksCount: this.tricksCount,
      landingsCount: this.landingsCount,
      crashesCount: this.crashesCount,
      comboCount: this.comboCount,
      bestCombo: this.bestCombo,
      comboMultiplier: this.comboMultiplier,
      bestComboMultiplier: this.bestComboMultiplier,
      comboTimer: this.comboTimer,
      recentTrick: this.recentTrick,
      lineWeight: this.lineWeight,
      kitePos: [this.kitePos.x, this.kitePos.y, this.kitePos.z],
      pilotPos: [this.pilotPos.x, this.pilotPos.y, this.pilotPos.z],
      pilotSpeed: pilotSpd,
      pilotSpeedMph: pilotSpd * MS_TO_MPH,
      pilotMotionLabel: this.pilotMotionLabel,
      gamepadConnected: this.gamepadConnected,
      gamepadName: this.gamepadName,
      muted: false
    };
  }
};

// src/platform.ts
var DEFAULT_SAVE = {
  bestScore: 0,
  bestTimeSec: 0,
  preferredMode: "regular",
  preferredLine: "medium",
  preferredLength: "standard",
  preferredLevel: "summit",
  progressiveStageIndex: 0,
  progressiveHighestUnlocked: 0,
  progressiveTourCompleted: false,
  muted: false,
  settings: { ...DEFAULT_CONTROL_SETTINGS },
  music: { ...DEFAULT_MUSIC_SETTINGS }
};
var STORAGE_KEY = "aero_breeze_records_v2";
var memoryFallback = /* @__PURE__ */ new Map();
function readFallback() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) ?? memoryFallback.get(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw);
    return sanitizeSave(parsed);
  } catch {
    const raw = memoryFallback.get(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    try {
      return sanitizeSave(JSON.parse(raw));
    } catch {
      return structuredClone(DEFAULT_SAVE);
    }
  }
}
function writeFallback(data) {
  const serialized = JSON.stringify(data);
  memoryFallback.set(STORAGE_KEY, serialized);
  try {
    window.localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
  }
}
function sanitizeSettings(raw) {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_CONTROL_SETTINGS };
  const validScheme = raw.controlScheme === "symmetric" || raw.controlScheme === "standard" || raw.controlScheme === "dualsense" || raw.controlScheme === "mouse" ? raw.controlScheme : DEFAULT_CONTROL_SETTINGS.controlScheme;
  return {
    steerSensitivity: Number.isFinite(raw.steerSensitivity) ? Math.min(2, Math.max(0.4, raw.steerSensitivity)) : DEFAULT_CONTROL_SETTINGS.steerSensitivity,
    deadzone: Number.isFinite(raw.deadzone) ? Math.min(0.25, Math.max(0, raw.deadzone)) : DEFAULT_CONTROL_SETTINGS.deadzone,
    invertPitch: Boolean(raw.invertPitch),
    bridlePresetDeg: Number.isFinite(raw.bridlePresetDeg) ? Math.min(44, Math.max(10, raw.bridlePresetDeg)) : DEFAULT_CONTROL_SETTINGS.bridlePresetDeg,
    controlScheme: validScheme,
    practiceWindMph: Number.isFinite(raw.practiceWindMph) ? Math.min(25, Math.max(5, Math.round(raw.practiceWindMph))) : DEFAULT_CONTROL_SETTINGS.practiceWindMph
  };
}
function sanitizeSave(raw) {
  if (!raw || typeof raw !== "object") return structuredClone(DEFAULT_SAVE);
  const validMode = raw.preferredMode === "progressive" || raw.preferredMode === "regular" ? raw.preferredMode : DEFAULT_SAVE.preferredMode;
  const validLine = raw.preferredLine === "light" || raw.preferredLine === "medium" || raw.preferredLine === "heavy" ? raw.preferredLine : DEFAULT_SAVE.preferredLine;
  const validLength = raw.preferredLength === "short" || raw.preferredLength === "standard" || raw.preferredLength === "long" ? raw.preferredLength : DEFAULT_SAVE.preferredLength;
  const validLevel = raw.preferredLevel === "pass" || raw.preferredLevel === "summit" || raw.preferredLevel === "beach" ? raw.preferredLevel : DEFAULT_SAVE.preferredLevel;
  const highestUnlocked = Number.isFinite(raw.progressiveHighestUnlocked) ? Math.min(2, Math.max(0, Math.floor(raw.progressiveHighestUnlocked))) : 0;
  const stageIdx = Number.isFinite(raw.progressiveStageIndex) ? Math.min(highestUnlocked, Math.max(0, Math.floor(raw.progressiveStageIndex))) : 0;
  return {
    bestScore: Number.isFinite(raw.bestScore) && raw.bestScore >= 0 ? Math.floor(raw.bestScore) : 0,
    bestTimeSec: Number.isFinite(raw.bestTimeSec) && raw.bestTimeSec >= 0 ? raw.bestTimeSec : 0,
    preferredMode: validMode,
    preferredLine: validLine,
    preferredLength: validLength,
    preferredLevel: validLevel,
    progressiveStageIndex: stageIdx,
    progressiveHighestUnlocked: highestUnlocked,
    progressiveTourCompleted: Boolean(raw.progressiveTourCompleted),
    muted: Boolean(raw.muted),
    settings: sanitizeSettings(raw.settings),
    music: sanitizeMusicSettings(raw.music)
  };
}
async function loadPersistentData() {
  const storage = window.pillowfort?.storage;
  if (!storage) {
    return readFallback();
  }
  try {
    const timeout = new Promise((resolve) => setTimeout(() => resolve(null), 500));
    const raw = await Promise.race([storage.get(STORAGE_KEY, void 0), timeout]);
    return sanitizeSave(raw);
  } catch {
    return readFallback();
  }
}
async function savePersistentData(data) {
  const clean = sanitizeSave(data);
  const storage = window.pillowfort?.storage;
  if (!storage) {
    writeFallback(clean);
    return;
  }
  try {
    await storage.set(STORAGE_KEY, clean);
  } catch {
    writeFallback(clean);
  }
}
function registerAutoSave(getter) {
  const storage = window.pillowfort?.storage;
  if (!storage?.onAutoSave) {
    return () => {
    };
  }
  return storage.onAutoSave(
    () => ({
      [STORAGE_KEY]: sanitizeSave(getter())
    }),
    { intervalMs: 1e4 }
  );
}
function updateTouchGamepad(active, needsDrone, controlScheme = "standard") {
  if (!window.pillowfort?.gamepad?.setControls) return;
  if (!active) {
    window.pillowfort?.gamepad?.setControls(null);
    return;
  }
  if (controlScheme === "symmetric") {
    const controls2 = {
      dpad: "arrows",
      x: { label: "L Hand", key: "S" },
      y: { label: "Axel", key: "Q" },
      a: { label: "R Hand", key: "Semicolon" },
      b: needsDrone ? { label: "Drone", key: "T" } : { label: "Pull", key: "Space" }
    };
    window.pillowfort?.gamepad?.setControls(controls2);
    return;
  }
  const controls = {
    dpad: "wasd",
    a: { label: "Pull", key: "Space" },
    b: { label: "Pop", key: "F" },
    y: { label: "Sprint", key: "Shift" },
    x: needsDrone ? { label: "Drone", key: "T" } : { label: "Reset", key: "R" }
  };
  window.pillowfort?.gamepad?.setControls(controls);
}

// src/services/pilotAuth.ts
var SUPABASE_URL = "https://lycqqbontfaidvpobkou.supabase.co";
var SUPABASE_KEY = "sb_publishable_2RCXL4WpNOGawZYJIbZLXA_bqPCTxlF";
var TOKEN_KEY = "aero_breeze_auth_token_v1";
function num(value, fallback = 0) {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(n) ? n : fallback;
}
function readSession(raw, token) {
  if (!raw || typeof raw !== "object") return null;
  const row = raw;
  const accountId = typeof row.account_id === "string" ? row.account_id : "";
  const callsign = typeof row.callsign === "string" ? row.callsign : "";
  const sessionToken = typeof row.token === "string" && row.token ? row.token : token;
  if (!accountId || !callsign || !sessionToken) return null;
  return {
    token: sessionToken,
    accountId,
    callsign,
    highScore: num(row.high_score),
    bestCombo: num(row.best_combo),
    bestComboMultiplier: num(row.best_combo_multiplier, 1),
    bestFlightTimeSec: num(row.best_flight_time_sec),
    totalFlights: num(row.total_flights),
    totalTricks: num(row.total_tricks),
    totalGates: num(row.total_gates),
    totalLandings: num(row.total_landings),
    totalCrashes: num(row.total_crashes)
  };
}
async function rpc(name, body) {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });
    const text = await res.text();
    let parsed = null;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = null;
      }
    }
    if (!res.ok) {
      const message = parsed && typeof parsed === "object" && typeof parsed.message === "string" ? parsed.message : "Could not reach the score server. Try again.";
      return { ok: false, message };
    }
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, message: "Could not reach the score server. Try again." };
  }
}
function readSavedToken() {
  try {
    const token = window.localStorage.getItem(TOKEN_KEY);
    return token && token.length >= 32 ? token : null;
  } catch {
    return null;
  }
}
function saveToken(token) {
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
  }
}
function clearSavedToken() {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
  }
}
async function createPilotAccount(callsign, password) {
  const result = await rpc("create_pilot_account", { p_callsign: callsign, p_password: password });
  if (!result.ok) return result;
  const session = readSession(result.data, "");
  if (!session) return { ok: false, message: "Could not create that account. Try again." };
  saveToken(session.token);
  return { ok: true, data: session };
}
async function signInPilot(callsign, password) {
  const result = await rpc("sign_in_pilot", { p_callsign: callsign, p_password: password });
  if (!result.ok) return result;
  const session = readSession(result.data, "");
  if (!session) return { ok: false, message: "Wrong callsign or password." };
  saveToken(session.token);
  return { ok: true, data: session };
}
async function restorePilotSession(token) {
  const result = await rpc("restore_pilot_session", { p_token: token });
  if (!result.ok) return result;
  const session = readSession(result.data, token);
  if (!session) return { ok: false, message: "Sign in again." };
  return { ok: true, data: session };
}
async function signOutPilot(token) {
  await rpc("sign_out_pilot", { p_token: token });
  clearSavedToken();
}
async function submitPilotScore(token, stats) {
  const result = await rpc("submit_pilot_score", {
    p_token: token,
    p_high_score: Math.floor(stats.highScore),
    p_best_combo: Math.floor(stats.bestCombo),
    p_best_combo_multiplier: stats.bestComboMultiplier,
    p_best_flight_time_sec: stats.bestFlightTimeSec,
    p_total_flights: Math.floor(stats.totalFlights),
    p_total_tricks: Math.floor(stats.totalTricks),
    p_total_gates: Math.floor(stats.totalGates),
    p_total_landings: Math.floor(stats.totalLandings),
    p_total_crashes: Math.floor(stats.totalCrashes)
  });
  if (!result.ok) return result;
  const session = readSession(result.data, token);
  if (!session) return { ok: false, message: "Could not save that score. Try again." };
  return { ok: true, data: session };
}
async function fetchLeaderboard(limit = 12) {
  try {
    const params = new URLSearchParams({
      select: "account_id,callsign,high_score,best_combo,best_combo_multiplier,best_flight_time_sec,total_flights,total_tricks",
      order: "high_score.desc,best_combo.desc,best_flight_time_sec.desc",
      limit: String(limit)
    });
    const res = await fetch(`${SUPABASE_URL}/rest/v1/pilot_scores?${params.toString()}`, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`
      }
    });
    if (!res.ok) return null;
    const rows = await res.json();
    if (!Array.isArray(rows)) return null;
    return rows.map((item) => {
      if (!item || typeof item !== "object") return null;
      const row = item;
      const accountId = typeof row.account_id === "string" ? row.account_id : "";
      const callsign = typeof row.callsign === "string" ? row.callsign : "";
      if (!accountId || !callsign) return null;
      return {
        accountId,
        callsign,
        highScore: num(row.high_score),
        bestCombo: num(row.best_combo),
        bestComboMultiplier: num(row.best_combo_multiplier, 1),
        bestFlightTimeSec: num(row.best_flight_time_sec),
        totalFlights: num(row.total_flights),
        totalTricks: num(row.total_tricks)
      };
    }).filter((row) => row !== null);
  } catch {
    return null;
  }
}

// src/services/profileService.ts
var PROFILES_STORAGE_KEY = "aero_breeze_pilot_profiles_v1";
var memoryFallback2 = /* @__PURE__ */ new Map();
function createDefaultStats() {
  return {
    highScore: 0,
    bestCombo: 0,
    bestComboMultiplier: 1,
    bestFlightTimeSec: 0,
    totalFlights: 0,
    totalTricks: 0,
    totalGates: 0,
    totalLandings: 0,
    totalCrashes: 0,
    lastPlayedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
function sanitizeCallsign(raw) {
  const cleaned = raw.replace(/[^a-zA-Z0-9 _-]/g, "").replace(/\s+/g, " ").trim().slice(0, 18);
  return cleaned;
}
function makePilotId(callsign) {
  const slug = callsign.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "pilot";
  return `pilot_${slug}_${Date.now().toString(36).slice(-4)}`;
}
function sanitizeStats(raw) {
  const base = createDefaultStats();
  if (!raw || typeof raw !== "object") return base;
  return {
    highScore: Number.isFinite(raw.highScore) && raw.highScore >= 0 ? Math.floor(raw.highScore) : 0,
    bestCombo: Number.isFinite(raw.bestCombo) && raw.bestCombo >= 0 ? Math.floor(raw.bestCombo) : 0,
    bestComboMultiplier: Number.isFinite(raw.bestComboMultiplier) && raw.bestComboMultiplier >= 1 ? Math.min(3, Math.round(raw.bestComboMultiplier * 10) / 10) : 1,
    bestFlightTimeSec: Number.isFinite(raw.bestFlightTimeSec) && raw.bestFlightTimeSec >= 0 ? raw.bestFlightTimeSec : 0,
    totalFlights: Number.isFinite(raw.totalFlights) && raw.totalFlights >= 0 ? Math.floor(raw.totalFlights) : 0,
    totalTricks: Number.isFinite(raw.totalTricks) && raw.totalTricks >= 0 ? Math.floor(raw.totalTricks) : 0,
    totalGates: Number.isFinite(raw.totalGates) && raw.totalGates >= 0 ? Math.floor(raw.totalGates) : 0,
    totalLandings: Number.isFinite(raw.totalLandings) && raw.totalLandings >= 0 ? Math.floor(raw.totalLandings) : 0,
    totalCrashes: Number.isFinite(raw.totalCrashes) && raw.totalCrashes >= 0 ? Math.floor(raw.totalCrashes) : 0,
    lastPlayedAt: typeof raw.lastPlayedAt === "string" && raw.lastPlayedAt ? raw.lastPlayedAt : base.lastPlayedAt
  };
}
function sanitizeStoreData(raw) {
  if (!raw || typeof raw !== "object") {
    return { schemaVersion: 1, activePilotId: null, profiles: [] };
  }
  const seenIds = /* @__PURE__ */ new Set();
  const profiles = [];
  if (Array.isArray(raw.profiles)) {
    for (const item of raw.profiles) {
      if (!item || typeof item !== "object") continue;
      const callsign = sanitizeCallsign(typeof item.callsign === "string" ? item.callsign : "");
      if (!callsign) continue;
      const id = typeof item.id === "string" && item.id && !seenIds.has(item.id) ? item.id : makePilotId(callsign);
      seenIds.add(id);
      profiles.push({
        id,
        callsign,
        createdAt: typeof item.createdAt === "string" && item.createdAt ? item.createdAt : (/* @__PURE__ */ new Date()).toISOString(),
        stats: sanitizeStats(item.stats)
      });
    }
  }
  const activePilotId = typeof raw.activePilotId === "string" && profiles.some((p) => p.id === raw.activePilotId) ? raw.activePilotId : profiles[0]?.id ?? null;
  return {
    schemaVersion: 1,
    activePilotId,
    profiles
  };
}
var LocalProfileBackend = class {
  async load() {
    const pfStorage = window.pillowfort?.storage;
    if (pfStorage) {
      try {
        const timeout = new Promise((resolve) => setTimeout(() => resolve(null), 450));
        const raw = await Promise.race([
          pfStorage.get(PROFILES_STORAGE_KEY, void 0),
          timeout
        ]);
        if (raw) {
          return sanitizeStoreData(raw);
        }
      } catch {
      }
    }
    try {
      const text = window.localStorage.getItem(PROFILES_STORAGE_KEY) ?? memoryFallback2.get(PROFILES_STORAGE_KEY);
      if (text) {
        return sanitizeStoreData(JSON.parse(text));
      }
    } catch {
      const text = memoryFallback2.get(PROFILES_STORAGE_KEY);
      if (text) {
        try {
          return sanitizeStoreData(JSON.parse(text));
        } catch {
        }
      }
    }
    return { schemaVersion: 1, activePilotId: null, profiles: [] };
  }
  async save(data) {
    const clean = sanitizeStoreData(data);
    const serialized = JSON.stringify(clean);
    memoryFallback2.set(PROFILES_STORAGE_KEY, serialized);
    try {
      window.localStorage.setItem(PROFILES_STORAGE_KEY, serialized);
    } catch {
    }
    const pfStorage = window.pillowfort?.storage;
    if (pfStorage) {
      try {
        await pfStorage.set(PROFILES_STORAGE_KEY, clean);
      } catch {
      }
    }
  }
};
var LOCAL_GUEST_ID = "local-guest";
var ProfileService = class {
  backend;
  data = { schemaVersion: 1, activePilotId: null, profiles: [] };
  initialized = false;
  sessionToken = null;
  remoteBoard = [];
  boardOffline = false;
  authNotice = "";
  pushTimer = 0;
  pushChain = Promise.resolve();
  constructor(backend = new LocalProfileBackend()) {
    this.backend = backend;
  }
  async init(legacyBestScore = 0, legacyBestTimeSec = 0) {
    this.data = await this.backend.load();
    this.initialized = true;
    if (this.data.profiles.length === 0) {
      const guest = this.ensureLocalGuest();
      if (legacyBestScore > 0) guest.stats.highScore = Math.floor(legacyBestScore);
      if (legacyBestTimeSec > 0) guest.stats.bestFlightTimeSec = legacyBestTimeSec;
      this.data.activePilotId = guest.id;
    } else if (!this.data.activePilotId) {
      this.data.activePilotId = this.data.profiles[0].id;
    }
    const savedToken = readSavedToken();
    if (savedToken) {
      const restored = await restorePilotSession(savedToken);
      if (restored.ok) {
        this.sessionToken = restored.data.token;
        this.adoptSession(restored.data, "replace");
      } else {
        clearSavedToken();
        this.sessionToken = null;
      }
    }
    await this.persist();
    await this.refreshLeaderboard();
    return this.getActivePilot();
  }
  isSignedIn() {
    return this.sessionToken !== null;
  }
  consumeAuthNotice() {
    const notice = this.authNotice;
    this.authNotice = "";
    return notice;
  }
  isLeaderboardOffline() {
    return this.boardOffline && this.remoteBoard.length === 0;
  }
  getStoreSnapshot() {
    return sanitizeStoreData(this.data);
  }
  getActivePilot() {
    const found = this.data.profiles.find((p) => p.id === this.data.activePilotId);
    if (found) return found;
    if (this.data.profiles.length > 0) {
      this.data.activePilotId = this.data.profiles[0].id;
      return this.data.profiles[0];
    }
    const created = this.createProfileInternal("SkyPilot");
    this.data.activePilotId = created.id;
    return created;
  }
  getProfiles() {
    return [...this.data.profiles];
  }
  getLeaderboard(limit = 12) {
    const activeId = this.sessionToken ? this.data.activePilotId : null;
    return this.remoteBoard.slice(0, limit).map((entry, idx) => ({
      ...entry,
      rank: idx + 1,
      isCurrent: entry.id === activeId
    }));
  }
  async refreshLeaderboard() {
    const rows = await fetchLeaderboard(12);
    if (!rows) {
      this.boardOffline = this.remoteBoard.length === 0;
      return;
    }
    this.boardOffline = false;
    const activeId = this.sessionToken ? this.data.activePilotId : null;
    this.remoteBoard = rows.map((row, idx) => ({
      rank: idx + 1,
      id: row.accountId,
      callsign: row.callsign,
      highScore: row.highScore,
      bestCombo: row.bestCombo,
      bestComboMultiplier: row.bestComboMultiplier,
      bestFlightTimeSec: row.bestFlightTimeSec,
      totalFlights: row.totalFlights,
      totalTricks: row.totalTricks,
      isCurrent: row.accountId === activeId
    }));
    if (this.sessionToken && activeId) {
      const mine = this.remoteBoard.find((entry) => entry.id === activeId);
      const pilot = this.data.profiles.find((profile) => profile.id === activeId);
      if (mine && pilot) {
        this.mergeStats(pilot.stats, {
          highScore: mine.highScore,
          bestCombo: mine.bestCombo,
          bestComboMultiplier: mine.bestComboMultiplier,
          bestFlightTimeSec: mine.bestFlightTimeSec,
          totalFlights: mine.totalFlights,
          totalTricks: mine.totalTricks,
          totalGates: pilot.stats.totalGates,
          totalLandings: pilot.stats.totalLandings,
          totalCrashes: pilot.stats.totalCrashes,
          lastPlayedAt: pilot.stats.lastPlayedAt
        });
      }
    }
  }
  async createAccount(rawCallsign, password) {
    const clean = sanitizeCallsign(rawCallsign);
    if (clean.length < 2) return { ok: false, message: "Callsign must be at least 2 characters." };
    if (password.length < 8 || password.length > 72) {
      return { ok: false, message: "Password must be 8 to 72 characters." };
    }
    const guestStats = this.sessionToken ? null : { ...this.getActivePilot().stats };
    const created = await createPilotAccount(clean, password);
    if (!created.ok) return created;
    this.sessionToken = created.data.token;
    this.adoptSession(created.data, "replace");
    if (guestStats && this.statsWorthPublishing(guestStats)) {
      const pilot = this.getActivePilot();
      this.mergeStats(pilot.stats, guestStats);
      await this.pushNow();
    }
    await this.persist();
    await this.refreshLeaderboard();
    return { ok: true, pilot: this.getActivePilot(), created: true };
  }
  async signInAccount(rawCallsign, password) {
    const clean = sanitizeCallsign(rawCallsign);
    if (clean.length < 2) return { ok: false, message: "Callsign must be at least 2 characters." };
    if (!password) return { ok: false, message: "Wrong callsign or password." };
    const signedIn = await signInPilot(clean, password);
    if (!signedIn.ok) return signedIn;
    this.sessionToken = signedIn.data.token;
    this.adoptSession(signedIn.data, "replace");
    await this.persist();
    await this.refreshLeaderboard();
    return { ok: true, pilot: this.getActivePilot(), created: false };
  }
  async signOutAccount() {
    const token = this.sessionToken;
    this.sessionToken = null;
    if (this.pushTimer) {
      window.clearTimeout(this.pushTimer);
      this.pushTimer = 0;
    }
    if (token) await signOutPilot(token);
    else clearSavedToken();
    const guest = this.ensureLocalGuest();
    guest.callsign = "SkyPilot";
    guest.stats = createDefaultStats();
    this.data.activePilotId = guest.id;
    await this.persist();
    await this.refreshLeaderboard();
  }
  async selectPilot(pilotId) {
    const found = this.data.profiles.find((p) => p.id === pilotId);
    if (!found) return null;
    this.data.activePilotId = found.id;
    found.stats.lastPlayedAt = (/* @__PURE__ */ new Date()).toISOString();
    await this.persist();
    return found;
  }
  async deletePilot(pilotId) {
    if (this.data.profiles.length <= 1) {
      const only = this.getActivePilot();
      only.stats = createDefaultStats();
      await this.persist();
      return only;
    }
    this.data.profiles = this.data.profiles.filter((p) => p.id !== pilotId);
    if (this.data.activePilotId === pilotId) {
      this.data.activePilotId = this.data.profiles[0]?.id ?? null;
    }
    await this.persist();
    return this.getActivePilot();
  }
  /**
   * Updates personal bests mid-flight (non-destructive; does not increment totalFlights).
   */
  async syncLiveRecords(run) {
    const pilot = this.getActivePilot();
    const score = Math.max(0, Math.floor(run.score));
    let isNewBest = false;
    if (score > pilot.stats.highScore) {
      pilot.stats.highScore = score;
      isNewBest = true;
    }
    if (run.bestCombo > pilot.stats.bestCombo) {
      pilot.stats.bestCombo = Math.floor(run.bestCombo);
    }
    if (run.bestComboMultiplier > pilot.stats.bestComboMultiplier) {
      pilot.stats.bestComboMultiplier = Math.round(run.bestComboMultiplier * 10) / 10;
    }
    if (run.flightTimeSec > pilot.stats.bestFlightTimeSec) {
      pilot.stats.bestFlightTimeSec = run.flightTimeSec;
    }
    pilot.stats.lastPlayedAt = (/* @__PURE__ */ new Date()).toISOString();
    if (this.initialized) {
      await this.persist();
    }
    if (this.sessionToken) {
      if (isNewBest) this.enqueuePush(true);
      else this.enqueuePush(false);
    }
    return isNewBest;
  }
  /**
   * Commits a completed flight run to the active pilot's cumulative stats and high scores.
   */
  async recordCompletedRun(run) {
    const pilot = this.getActivePilot();
    const score = Math.max(0, Math.floor(run.score));
    const isNewBest = score > pilot.stats.highScore && score > 0;
    if (score > pilot.stats.highScore) {
      pilot.stats.highScore = score;
    }
    if (run.bestCombo > pilot.stats.bestCombo) {
      pilot.stats.bestCombo = Math.floor(run.bestCombo);
    }
    if (run.bestComboMultiplier > pilot.stats.bestComboMultiplier) {
      pilot.stats.bestComboMultiplier = Math.round(run.bestComboMultiplier * 10) / 10;
    }
    if (run.flightTimeSec > pilot.stats.bestFlightTimeSec) {
      pilot.stats.bestFlightTimeSec = run.flightTimeSec;
    }
    if (run.flightTimeSec >= 1 || score > 0) {
      pilot.stats.totalFlights += 1;
      pilot.stats.totalTricks += Math.max(0, Math.floor(run.tricksCount));
      pilot.stats.totalGates += Math.max(0, Math.floor(run.gatesCleared));
      pilot.stats.totalLandings += Math.max(0, Math.floor(run.landingsCount));
      pilot.stats.totalCrashes += Math.max(0, Math.floor(run.crashesCount));
    }
    pilot.stats.lastPlayedAt = (/* @__PURE__ */ new Date()).toISOString();
    if (this.initialized) {
      await this.persist();
    }
    if (this.sessionToken) this.enqueuePush(true);
    return { pilot, isNewBest };
  }
  ensureLocalGuest() {
    const existing = this.data.profiles.find((profile) => profile.id === LOCAL_GUEST_ID);
    if (existing) return existing;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const guest = {
      id: LOCAL_GUEST_ID,
      callsign: "SkyPilot",
      createdAt: now,
      stats: createDefaultStats()
    };
    this.data.profiles.push(guest);
    return guest;
  }
  adoptSession(session, mode) {
    let pilot = this.data.profiles.find((profile) => profile.id === session.accountId);
    if (!pilot) {
      pilot = {
        id: session.accountId,
        callsign: session.callsign,
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        stats: createDefaultStats()
      };
      this.data.profiles.push(pilot);
    }
    pilot.callsign = session.callsign;
    if (mode === "replace") {
      pilot.stats = this.statsFromSession(session);
    }
    this.data.activePilotId = pilot.id;
  }
  statsFromSession(session) {
    return {
      highScore: Math.max(0, Math.floor(session.highScore)),
      bestCombo: Math.max(0, Math.floor(session.bestCombo)),
      bestComboMultiplier: Math.min(3, Math.max(1, Math.round(session.bestComboMultiplier * 10) / 10)),
      bestFlightTimeSec: Math.max(0, session.bestFlightTimeSec),
      totalFlights: Math.max(0, Math.floor(session.totalFlights)),
      totalTricks: Math.max(0, Math.floor(session.totalTricks)),
      totalGates: Math.max(0, Math.floor(session.totalGates)),
      totalLandings: Math.max(0, Math.floor(session.totalLandings)),
      totalCrashes: Math.max(0, Math.floor(session.totalCrashes)),
      lastPlayedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  mergeStats(target, incoming) {
    target.highScore = Math.max(target.highScore, incoming.highScore);
    if (incoming.bestCombo > target.bestCombo) target.bestCombo = incoming.bestCombo;
    if (incoming.bestComboMultiplier > target.bestComboMultiplier) {
      target.bestComboMultiplier = incoming.bestComboMultiplier;
    }
    if (incoming.bestFlightTimeSec > target.bestFlightTimeSec) {
      target.bestFlightTimeSec = incoming.bestFlightTimeSec;
    }
    target.totalFlights = Math.max(target.totalFlights, incoming.totalFlights);
    target.totalTricks = Math.max(target.totalTricks, incoming.totalTricks);
    target.totalGates = Math.max(target.totalGates, incoming.totalGates);
    target.totalLandings = Math.max(target.totalLandings, incoming.totalLandings);
    target.totalCrashes = Math.max(target.totalCrashes, incoming.totalCrashes);
    target.lastPlayedAt = (/* @__PURE__ */ new Date()).toISOString();
  }
  statsWorthPublishing(stats) {
    return stats.highScore > 0 || stats.bestCombo > 0 || stats.bestFlightTimeSec > 0 || stats.totalFlights > 0;
  }
  enqueuePush(immediate) {
    if (!this.sessionToken) return;
    if (this.pushTimer) {
      window.clearTimeout(this.pushTimer);
      this.pushTimer = 0;
    }
    if (immediate) {
      this.pushChain = this.pushChain.then(() => this.pushNow()).catch(() => void 0);
      return;
    }
    this.pushTimer = window.setTimeout(() => {
      this.pushTimer = 0;
      this.pushChain = this.pushChain.then(() => this.pushNow()).catch(() => void 0);
    }, 800);
  }
  async pushNow() {
    const token = this.sessionToken;
    if (!token) return;
    const pilot = this.getActivePilot();
    if (pilot.id === LOCAL_GUEST_ID) return;
    const result = await submitPilotScore(token, pilot.stats);
    if (!result.ok) {
      if (/sign in again/i.test(result.message)) {
        this.sessionToken = null;
        clearSavedToken();
        this.authNotice = "Sign in again to save your score.";
      }
      return;
    }
    const current = this.data.profiles.find((profile) => profile.id === result.data.accountId);
    if (current) this.mergeStats(current.stats, this.statsFromSession(result.data));
  }
  createProfileInternal(callsign) {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const profile = {
      id: makePilotId(callsign),
      callsign,
      createdAt: now,
      stats: createDefaultStats()
    };
    this.data.profiles.push(profile);
    return profile;
  }
  async persist() {
    await this.backend.save(this.data);
  }
};
var profileService = new ProfileService();

// src/ui/HudOverlay.ts
var HudOverlay = class {
  gameMode = "regular";
  progressiveStageIndex = 0;
  progressiveHighestUnlocked = 0;
  progressiveTourCompleted = false;
  lastProgressiveStatus = "none";
  selectedLine = "medium";
  selectedLength = "standard";
  selectedLevel = "summit";
  settings;
  music = { ...DEFAULT_MUSIC_SETTINGS };
  allSoundOff = false;
  settingsOpen = false;
  profileOpen = false;
  pauseOpen = false;
  controlsOpen = false;
  profileTab = "account";
  reopenPauseAfterModal = false;
  closingForSwitch = false;
  hudChromeHidden = false;
  combosOpen;
  activePilotCallsign = "SkyPilot";
  lastRunWasNewBest = false;
  callbacks;
  hudChromeStorageKey = "pilotkite-hud-chrome-hidden";
  uiLayer = document.getElementById("ui-layer");
  hudFlyChrome = document.getElementById("hud-fly-chrome");
  btnUiChrome = document.getElementById("btn-ui-chrome");
  btnUiChromeLabel = document.getElementById("btn-ui-chrome-label");
  btnHideUi = document.getElementById("btn-hide-ui");
  titleOverlay = document.getElementById("title-overlay");
  gameoverOverlay = document.getElementById("gameover-overlay");
  settingsOverlay = document.getElementById("settings-overlay");
  profileOverlay = document.getElementById("profile-overlay");
  pauseOverlay = document.getElementById("pause-overlay");
  controlsOverlay = document.getElementById("controls-overlay");
  btnModeRegular = document.getElementById("btn-mode-regular");
  btnModeProgressive = document.getElementById("btn-mode-progressive");
  titleLocationLabel = document.getElementById("title-location-label");
  titleLevelGrid = document.getElementById("title-level-grid");
  titleLineGrid = document.getElementById("title-line-grid");
  titleLengthGrid = document.getElementById("title-length-grid");
  titleLineAdvisor = document.getElementById("title-line-advisor");
  titleAdvisorBadge = document.getElementById("title-advisor-badge");
  titleAdvisorText = document.getElementById("title-advisor-text");
  gameoverLineGrid = document.getElementById("gameover-line-grid");
  gameoverLengthGrid = document.getElementById("gameover-length-grid");
  gameoverLineAdvisor = document.getElementById("gameover-line-advisor");
  gameoverAdvisorBadge = document.getElementById("gameover-advisor-badge");
  gameoverAdvisorText = document.getElementById("gameover-advisor-text");
  gameoverStageBadge = document.getElementById("gameover-stage-badge");
  gameoverHintBox = document.getElementById("gameover-hint-box");
  gameoverSwapLabel = document.getElementById("gameover-swap-label");
  summaryBestLabel = document.getElementById("summary-best-label");
  btnNextStage = document.getElementById("btn-next-stage");
  btnGameoverSetup = document.getElementById("btn-gameover-setup");
  hudProgressiveBar = document.getElementById("hud-progressive-bar");
  progStageTitle = document.getElementById("prog-stage-title");
  progWindTag = document.getElementById("prog-wind-tag");
  progScoreText = document.getElementById("prog-score-text");
  progTimerText = document.getElementById("prog-timer-text");
  progFill = document.getElementById("prog-fill");
  combosPanel = document.getElementById("hud-combos-panel");
  combosBodyControls = document.getElementById("combos-body-controls");
  comboKeyAxel = document.getElementById("combo-key-axel");
  comboKeyTurtle = document.getElementById("combo-key-turtle");
  comboKeyLazy = document.getElementById("combo-key-lazy");
  comboKeyFade = document.getElementById("combo-key-fade");
  comboKeyStall = document.getElementById("combo-key-stall");
  hudControlsHint = document.getElementById("hud-controls-hint");
  titleControlsLegend = document.getElementById("title-controls-legend");
  btnStart = document.getElementById("btn-start");
  btnTitleSettings = document.getElementById("btn-title-settings");
  btnTitleControls = document.getElementById("btn-title-controls");
  btnTitleProfile = document.getElementById("btn-title-profile");
  btnTitleLeaderboard = document.getElementById("btn-title-leaderboard");
  btnTitleLeaderboard2 = document.getElementById("btn-title-leaderboard-2");
  btnPilotTop = document.getElementById("btn-pilot-top");
  btnLeaderboardTop = document.getElementById("btn-leaderboard-top");
  btnControlsTop = document.getElementById("btn-controls-top");
  btnGameoverProfile = document.getElementById("btn-gameover-profile");
  btnProfileClose = document.getElementById("btn-profile-close");
  btnProfileX = document.getElementById("btn-profile-x");
  btnProfileTabAccount = document.getElementById("btn-profile-tab-account");
  btnProfileTabLeaderboard = document.getElementById("btn-profile-tab-leaderboard");
  profileTabAccount = document.getElementById("profile-tab-account");
  profileTabLeaderboard = document.getElementById("profile-tab-leaderboard");
  profileOverlayTitle = document.getElementById("profile-overlay-title");
  profileOverlaySub = document.getElementById("profile-overlay-sub");
  controlsOverlaySub = document.getElementById("controls-overlay-sub");
  controlsFlightList = document.getElementById("controls-flight-list");
  controlsTricksList = document.getElementById("controls-tricks-list");
  btnControlsClose = document.getElementById("btn-controls-close");
  btnControlsX = document.getElementById("btn-controls-x");
  btnControlsOpenSettings = document.getElementById("btn-controls-open-settings");
  btnPauseFab = document.getElementById("btn-pause-fab");
  btnPauseControls = document.getElementById("btn-pause-controls");
  btnPauseLeaderboard = document.getElementById("btn-pause-leaderboard");
  pilotAuthSignedOut = document.getElementById("pilot-auth-signed-out");
  pilotAuthSignedIn = document.getElementById("pilot-auth-signed-in");
  pilotSessionName = document.getElementById("pilot-session-name");
  btnAuthModeSignIn = document.getElementById("btn-auth-mode-signin");
  btnAuthModeCreate = document.getElementById("btn-auth-mode-create");
  pilotSigninForm = document.getElementById("pilot-signin-form");
  pilotCallsignInput = document.getElementById("pilot-callsign-input");
  pilotPasswordInput = document.getElementById("pilot-password-input");
  pilotPasswordConfirm = document.getElementById("pilot-password-confirm");
  pilotConfirmWrap = document.getElementById("pilot-confirm-wrap");
  btnPilotSignIn = document.getElementById("btn-pilot-signin");
  btnPilotSignOut = document.getElementById("btn-pilot-signout");
  pilotSigninNote = document.getElementById("pilot-signin-note");
  pilotSigninError = document.getElementById("pilot-signin-error");
  authMode = "signin";
  authPending = false;
  titlePilotCallsign = document.getElementById("title-pilot-callsign");
  titlePilotMeta = document.getElementById("title-pilot-meta");
  profileActiveName = document.getElementById("profile-active-name");
  profileStatBest = document.getElementById("profile-stat-best");
  profileStatCombo = document.getElementById("profile-stat-combo");
  profileStatTime = document.getElementById("profile-stat-time");
  profileStatFlights = document.getElementById("profile-stat-flights");
  profileLeaderboardList = document.getElementById("profile-leaderboard-list");
  summaryPilotName = document.getElementById("summary-pilot-name");
  gameoverNewBest = document.getElementById("gameover-new-best");
  btnRelaunch = document.getElementById("btn-relaunch");
  btnDroneGameover = document.getElementById("btn-drone-gameover");
  btnResetLaunch = document.getElementById("btn-reset-launch");
  btnDroneTop = document.getElementById("btn-drone-top");
  btnLocation = document.getElementById("btn-location");
  btnCombos = document.getElementById("btn-combos");
  btnCombosClose = document.getElementById("btn-combos-close");
  btnSetup = document.getElementById("btn-setup");
  btnPause = document.getElementById("btn-pause");
  btnSettings = document.getElementById("btn-settings");
  btnMute = document.getElementById("btn-mute");
  btnPauseResume = document.getElementById("btn-pause-resume");
  btnPauseSettings = document.getElementById("btn-pause-settings");
  btnRescueInline = document.getElementById("btn-rescue-inline");
  btnResetInline = document.getElementById("btn-reset-inline");
  btnSettingsClose = document.getElementById("btn-settings-close");
  btnSettingsReset = document.getElementById("btn-settings-reset");
  setLevelVal = document.getElementById("set-level-val");
  setWindSlider = document.getElementById("set-wind");
  setWindVal = document.getElementById("set-wind-val");
  setSchemeVal = document.getElementById("set-scheme-val");
  setSchemeDesc = document.getElementById("set-scheme-desc");
  setLengthVal = document.getElementById("set-length-val");
  setWeightVal = document.getElementById("set-weight-val");
  setSensSlider = document.getElementById("set-sens");
  setSensVal = document.getElementById("set-sens-val");
  setDeadzoneSlider = document.getElementById("set-deadzone");
  setDeadzoneVal = document.getElementById("set-deadzone-val");
  setInvertBtn = document.getElementById("set-invert-btn");
  setBridleSlider = document.getElementById("set-bridle");
  setBridleVal = document.getElementById("set-bridle-val");
  hudScore = document.getElementById("hud-score");
  hudCombo = document.getElementById("hud-combo");
  hudBest = document.getElementById("hud-best");
  hudAirspeed = document.getElementById("hud-airspeed");
  hudAltitude = document.getElementById("hud-altitude");
  hudWindArrow = document.getElementById("hud-wind-arrow");
  hudWindSpeed = document.getElementById("hud-wind-speed");
  hudWindDesc = document.getElementById("hud-wind-desc");
  hudAlert = document.getElementById("hud-alert");
  hudAlertText = document.getElementById("hud-alert-text");
  hudToast = document.getElementById("hud-toast");
  hudToastText = document.getElementById("hud-toast-text");
  hudLineLabel = document.getElementById("hud-line-label");
  hudTensionVal = document.getElementById("hud-tension-val");
  hudTensionFill = document.getElementById("hud-tension-fill");
  hudLrTension = document.getElementById("hud-lr-tension");
  hudPilotStance = document.getElementById("hud-pilot-stance");
  hudPitch = document.getElementById("hud-pitch");
  hudLength = document.getElementById("hud-length");
  hudWraps = document.getElementById("hud-wraps");
  hudLineHealth = document.getElementById("hud-line-health");
  hudIntegrity = document.getElementById("hud-integrity");
  hudTelemetry = document.getElementById("hud-telemetry");
  hudBottom = document.getElementById("hud-bottom");
  gameoverTitle = document.getElementById("gameover-title");
  gameoverReason = document.getElementById("gameover-reason");
  summaryScore = document.getElementById("summary-score");
  summaryBest = document.getElementById("summary-best");
  summaryTime = document.getElementById("summary-time");
  summaryFeats = document.getElementById("summary-feats");
  toastTimer = 0;
  constructor(initialLine, initialLength, initialLevel, initialSettings, callbacks, initialMode = "regular", initialStageIndex = 0, initialHighestUnlocked = 0, initialTourCompleted = false) {
    this.gameMode = initialMode;
    this.progressiveStageIndex = initialStageIndex;
    this.progressiveHighestUnlocked = initialHighestUnlocked;
    this.progressiveTourCompleted = initialTourCompleted;
    this.selectedLine = initialLine;
    this.selectedLength = initialLength;
    this.selectedLevel = initialLevel;
    this.settings = { ...initialSettings };
    this.callbacks = callbacks;
    this.combosOpen = window.innerWidth >= 600;
    this.hudChromeHidden = this.loadHudChromePreference();
    this.renderLevelCards(this.titleLevelGrid);
    this.renderLengthCards(this.titleLengthGrid);
    this.renderLengthCards(this.gameoverLengthGrid);
    this.renderLineCards(this.titleLineGrid);
    this.renderLineCards(this.gameoverLineGrid);
    this.syncModeUi();
    this.syncSettingsControls();
    this.syncControlsGuide();
    this.syncCombosButton();
    this.syncHudChrome();
    this.bindMusicControls();
    this.bindAllSoundControls();
    this.btnModeRegular.addEventListener("click", () => {
      if (this.gameMode === "regular") return;
      this.setGameMode("regular", this.progressiveStageIndex);
      this.callbacks.onSelectMode("regular", this.progressiveStageIndex);
    });
    this.btnModeProgressive.addEventListener("click", () => {
      if (this.gameMode === "progressive") return;
      this.setGameMode("progressive", this.progressiveStageIndex);
      this.callbacks.onSelectMode("progressive", this.progressiveStageIndex);
    });
    this.btnStart.addEventListener(
      "click",
      () => this.callbacks.onLaunch(this.selectedLine, this.selectedLength, this.selectedLevel)
    );
    this.btnTitleSettings.addEventListener("click", () => this.setSettingsOpen(true));
    this.btnTitleControls?.addEventListener("click", () => this.setControlsOpen(true));
    this.btnTitleProfile.addEventListener("click", () => this.openAccount());
    this.btnTitleLeaderboard?.addEventListener("click", () => this.openLeaderboard());
    this.btnTitleLeaderboard2?.addEventListener("click", () => this.openLeaderboard());
    this.btnPilotTop.addEventListener("click", () => this.openAccount());
    this.btnLeaderboardTop?.addEventListener("click", () => this.openLeaderboard());
    this.btnControlsTop?.addEventListener("click", () => this.setControlsOpen(true));
    this.btnGameoverProfile.addEventListener("click", () => this.openLeaderboard());
    this.btnProfileClose.addEventListener("click", () => this.setProfileOpen(false));
    this.btnProfileX.addEventListener("click", () => this.setProfileOpen(false));
    this.btnProfileTabAccount?.addEventListener("click", () => this.setProfileTab("account"));
    this.btnProfileTabLeaderboard?.addEventListener("click", () => this.setProfileTab("leaderboard"));
    this.profileOverlay.addEventListener("click", (e) => {
      if (e.target === this.profileOverlay) {
        this.setProfileOpen(false);
      }
    });
    this.btnControlsClose?.addEventListener("click", () => this.setControlsOpen(false));
    this.btnControlsX?.addEventListener("click", () => this.setControlsOpen(false));
    this.btnControlsOpenSettings?.addEventListener("click", () => {
      this.setControlsOpen(false);
      this.setSettingsOpen(true);
    });
    this.controlsOverlay?.addEventListener("click", (e) => {
      if (e.target === this.controlsOverlay) {
        this.setControlsOpen(false);
      }
    });
    this.controlsOverlay?.querySelectorAll("#controls-scheme-row [data-scheme]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const scheme = btn.dataset.scheme;
        if (!scheme || scheme === this.settings.controlScheme) return;
        this.settings = { ...this.settings, controlScheme: scheme };
        this.syncSettingsControls();
        this.syncControlsGuide();
        this.syncControlsOverlay();
        this.callbacks.onSettingsChange({ ...this.settings });
      });
    });
    this.btnPauseFab?.addEventListener("click", () => this.togglePause());
    this.btnUiChrome?.addEventListener("click", () => this.toggleHudChrome());
    this.btnHideUi?.addEventListener("click", () => this.setHudChromeHidden(true));
    this.btnPauseControls?.addEventListener("click", () => {
      this.reopenPauseAfterModal = true;
      this.setControlsOpen(true);
    });
    this.btnPauseLeaderboard?.addEventListener("click", () => {
      this.reopenPauseAfterModal = true;
      this.openLeaderboard();
    });
    this.btnAuthModeSignIn.addEventListener("click", () => this.setAuthMode("signin"));
    this.btnAuthModeCreate.addEventListener("click", () => this.setAuthMode("create"));
    this.btnPilotSignOut.addEventListener("click", () => {
      this.pilotSigninError.textContent = "";
      this.callbacks.onSignOutPilot();
    });
    this.pilotSigninForm.addEventListener("submit", (e) => {
      e.preventDefault();
      if (this.authPending) return;
      const callsign = this.pilotCallsignInput.value.trim();
      const password = this.pilotPasswordInput.value;
      if (callsign.length < 2) {
        this.pilotSigninError.textContent = "Callsign must be at least 2 characters.";
        return;
      }
      if (this.authMode === "create") {
        if (password.length < 8) {
          this.pilotSigninError.textContent = "Password must be at least 8 characters.";
          return;
        }
        if (password !== this.pilotPasswordConfirm.value) {
          this.pilotSigninError.textContent = "Those passwords do not match.";
          return;
        }
        this.pilotSigninError.textContent = "";
        this.setAuthPending(true);
        this.callbacks.onCreatePilot(callsign, password);
        return;
      }
      if (!password) {
        this.pilotSigninError.textContent = "Enter the password for this callsign.";
        return;
      }
      this.pilotSigninError.textContent = "";
      this.setAuthPending(true);
      this.callbacks.onSignInPilot(callsign, password);
    });
    this.setAuthMode("signin");
    this.btnNextStage.addEventListener("click", () => this.callbacks.onNextStage());
    this.btnGameoverSetup.addEventListener("click", () => {
      this.setSettingsOpen(false);
      this.setProfileOpen(false);
      this.callbacks.onOpenSetup();
    });
    this.btnRelaunch.addEventListener("click", () => {
      if (this.gameMode === "progressive") {
        if (this.lastProgressiveStatus === "tour_complete") {
          this.callbacks.onPlayTourAgain();
        } else {
          this.callbacks.onRetryStage();
        }
      } else {
        this.callbacks.onLaunch(this.selectedLine, this.selectedLength, this.selectedLevel);
      }
    });
    this.btnDroneGameover.addEventListener("click", () => this.callbacks.onDeployDrone());
    this.btnDroneTop.addEventListener("click", () => this.callbacks.onDeployDrone());
    this.btnResetLaunch.addEventListener("click", () => this.callbacks.onResetLaunch());
    this.btnResetInline.addEventListener("click", () => this.callbacks.onResetLaunch());
    this.btnLocation.addEventListener("click", () => {
      if (this.gameMode === "progressive") return;
      const order = ["summit", "pass", "beach"];
      const next = order[(order.indexOf(this.selectedLevel) + 1) % order.length];
      this.setSelectedLevel(next);
      this.callbacks.onSelectLevel(next);
      this.showToast(`Switched to ${LEVEL_SPECS[next].name}`, "info");
    });
    this.btnCombos.addEventListener("click", () => this.toggleCombos());
    this.btnCombosClose.addEventListener("click", () => this.setCombosOpen(false));
    this.btnSetup.addEventListener("click", () => {
      this.setSettingsOpen(false);
      this.setProfileOpen(false);
      this.callbacks.onOpenSetup();
    });
    this.btnPause?.addEventListener("click", () => this.togglePause());
    this.btnSettings.addEventListener("click", () => this.toggleSettings());
    this.btnMute.addEventListener("click", () => this.callbacks.onToggleMute());
    this.btnRescueInline.addEventListener("click", () => this.callbacks.onDeployDrone());
    this.btnPauseResume.addEventListener("click", () => this.setPauseOpen(false));
    this.btnPauseSettings.addEventListener("click", () => {
      this.reopenPauseAfterModal = true;
      this.setSettingsOpen(true);
    });
    this.pauseOverlay.addEventListener("click", (e) => {
      if (e.target === this.pauseOverlay) {
        this.setPauseOpen(false);
      }
    });
    this.btnSettingsClose.addEventListener("click", () => this.setSettingsOpen(false));
    document.getElementById("btn-settings-x")?.addEventListener("click", () => this.setSettingsOpen(false));
    this.settingsOverlay.addEventListener("click", (e) => {
      if (e.target === this.settingsOverlay) {
        this.setSettingsOpen(false);
      }
    });
    this.btnSettingsReset.addEventListener("click", () => {
      this.settings = { ...DEFAULT_CONTROL_SETTINGS };
      this.syncSettingsControls();
      this.syncControlsGuide();
      this.callbacks.onSettingsChange({ ...this.settings });
    });
    this.setWindSlider.addEventListener("input", () => {
      this.settings.practiceWindMph = parseInt(this.setWindSlider.value, 10);
      this.syncSettingsControls();
      this.syncLineAdvisor();
      this.callbacks.onSettingsChange({ ...this.settings });
    });
    this.setSensSlider.addEventListener("input", () => {
      this.settings.steerSensitivity = parseFloat(this.setSensSlider.value);
      this.syncSettingsControls();
      this.callbacks.onSettingsChange({ ...this.settings });
    });
    this.setDeadzoneSlider.addEventListener("input", () => {
      this.settings.deadzone = parseFloat(this.setDeadzoneSlider.value);
      this.syncSettingsControls();
      this.callbacks.onSettingsChange({ ...this.settings });
    });
    this.setInvertBtn.addEventListener("click", () => {
      this.settings.invertPitch = !this.settings.invertPitch;
      this.syncSettingsControls();
      this.callbacks.onSettingsChange({ ...this.settings });
    });
    this.setBridleSlider.addEventListener("input", () => {
      this.settings.bridlePresetDeg = parseInt(this.setBridleSlider.value, 10);
      this.syncSettingsControls();
      this.callbacks.onSettingsChange({ ...this.settings });
    });
    document.querySelectorAll(".preset-btn[data-level]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const lvl = btn.dataset.level ?? "pass";
        this.setSelectedLevel(lvl);
        this.callbacks.onSelectLevel(lvl);
      });
    });
    document.querySelectorAll("[data-scheme]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const scheme = btn.dataset.scheme ?? "standard";
        if (this.settings.controlScheme !== scheme) {
          this.settings.controlScheme = scheme;
          this.syncSettingsControls();
          this.syncControlsGuide();
          this.callbacks.onSettingsChange({ ...this.settings });
          const label = scheme === "dualsense" ? "Controls: PS5 DualSense" : scheme === "symmetric" ? "Controls: Symmetric Two-Handed" : scheme === "mouse" ? "Controls: Mouse Flight" : "Controls: Standard Keyboard";
          this.showToast(label, "info");
        }
      });
    });
    document.querySelectorAll(".preset-btn[data-bridle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const deg = parseInt(btn.dataset.bridle ?? "24", 10);
        this.settings.bridlePresetDeg = deg;
        this.syncSettingsControls();
        this.callbacks.onSettingsChange({ ...this.settings });
      });
    });
    document.querySelectorAll(".preset-btn[data-length]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const len = btn.dataset.length ?? "standard";
        this.setSelectedLength(len);
        this.callbacks.onSelectLength(len);
      });
    });
    document.querySelectorAll(".preset-btn[data-weight]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const w = btn.dataset.weight ?? "medium";
        this.setSelectedLine(w);
        this.callbacks.onSelectLine(w);
      });
    });
  }
  setControlScheme(scheme) {
    this.settings.controlScheme = scheme;
    this.syncSettingsControls();
    this.syncControlsGuide();
  }
  setGamepadStatus(connected, name) {
    const titlePill = document.getElementById("title-gamepad-pill");
    const settingsPill = document.getElementById("settings-gamepad-pill");
    const isDualSense = Boolean(name && /dualsense|054c|playstation|wireless controller|sony/i.test(name));
    if (titlePill) {
      titlePill.textContent = connected ? isDualSense ? "Connected" : "Pad Ready" : "USB / BT";
      titlePill.classList.toggle("connected", connected);
    }
    if (settingsPill) {
      settingsPill.textContent = connected ? isDualSense ? "DualSense Connected" : "Controller Connected" : "No Controller";
      settingsPill.classList.toggle("connected", connected);
    }
  }
  isSettingsOpen() {
    return this.settingsOpen;
  }
  isPauseOpen() {
    return this.pauseOpen;
  }
  isProfileOpen() {
    return this.profileOpen;
  }
  isControlsOpen() {
    return this.controlsOpen;
  }
  isAnyModalOpen() {
    return this.settingsOpen || this.profileOpen || this.pauseOpen || this.controlsOpen;
  }
  loadHudChromePreference() {
    try {
      const saved = localStorage.getItem(this.hudChromeStorageKey);
      if (saved === "1") return true;
      if (saved === "0") return false;
    } catch {
    }
    return window.innerWidth <= 900 || "ontouchstart" in window && window.innerWidth <= 1100;
  }
  persistHudChromePreference() {
    try {
      localStorage.setItem(this.hudChromeStorageKey, this.hudChromeHidden ? "1" : "0");
    } catch {
    }
  }
  setHudChromeHidden(hidden) {
    this.hudChromeHidden = hidden;
    this.persistHudChromePreference();
    this.syncHudChrome();
    if (hidden) {
      this.setCombosOpen(false);
      this.showToast("Clean view on \u2014 tap Show UI anytime", "info");
    } else {
      this.showToast("All flight buttons restored", "info");
    }
  }
  toggleHudChrome() {
    this.setHudChromeHidden(!this.hudChromeHidden);
  }
  syncHudChrome() {
    this.uiLayer?.classList.toggle("hud-clean", this.hudChromeHidden);
    this.btnUiChrome?.classList.toggle("is-clean", this.hudChromeHidden);
    if (this.btnUiChromeLabel) {
      this.btnUiChromeLabel.textContent = this.hudChromeHidden ? "Show UI" : "Hide UI";
    }
    if (this.btnUiChrome) {
      this.btnUiChrome.title = this.hudChromeHidden ? "Bring all flight buttons back" : "Clear buttons for a clean flight view";
      this.btnUiChrome.setAttribute("aria-label", this.hudChromeHidden ? "Show UI" : "Hide UI");
    }
    if (this.btnHideUi) {
      this.btnHideUi.textContent = "Hide UI";
    }
  }
  syncPauseButtons() {
    const open = this.pauseOpen;
    if (this.btnPause) {
      this.btnPause.textContent = open ? "\u25B6 Resume" : "\u23F8 Pause";
      this.btnPause.classList.toggle("is-paused", open);
    }
    if (this.btnPauseFab) {
      this.btnPauseFab.classList.toggle("is-paused", open);
      const label = this.btnPauseFab.querySelector("span:not(.pause-fab-esc)");
      if (label) label.textContent = open ? "\u25B6 Resume" : "\u23F8 Pause";
    }
  }
  setProfileTab(tab) {
    this.profileTab = tab;
    const onBoard = tab === "leaderboard";
    this.btnProfileTabAccount?.classList.toggle("active", !onBoard);
    this.btnProfileTabLeaderboard?.classList.toggle("active", onBoard);
    this.btnProfileTabAccount?.setAttribute("aria-selected", String(!onBoard));
    this.btnProfileTabLeaderboard?.setAttribute("aria-selected", String(onBoard));
    this.profileTabAccount?.classList.toggle("hidden", onBoard);
    this.profileTabLeaderboard?.classList.toggle("hidden", !onBoard);
    if (this.profileOverlayTitle) {
      this.profileOverlayTitle.textContent = onBoard ? "Shared Leaderboard" : "Pilot Logbook";
    }
    if (this.profileOverlaySub) {
      this.profileOverlaySub.textContent = onBoard ? "View every pilot score. Sign in on the Account tab to save your flights." : "Create a password so only you can sign in with your callsign. Scores stay on the shared leaderboard.";
    }
  }
  openLeaderboard() {
    this.setProfileTab("leaderboard");
    this.setProfileOpen(true);
  }
  openAccount() {
    this.setProfileTab("account");
    this.setProfileOpen(true);
  }
  maybeReopenPause() {
    if (this.closingForSwitch || !this.reopenPauseAfterModal) return;
    if (this.settingsOpen || this.profileOpen || this.controlsOpen || this.pauseOpen) return;
    this.reopenPauseAfterModal = false;
    this.setPauseOpen(true);
  }
  closeModalsForSwitch(keep) {
    this.closingForSwitch = true;
    if (keep !== "pause" && this.pauseOpen) {
      this.reopenPauseAfterModal = true;
      this.setPauseOpen(false);
    }
    if (keep !== "settings" && this.settingsOpen) this.setSettingsOpen(false);
    if (keep !== "controls" && this.controlsOpen) this.setControlsOpen(false);
    if (keep !== "profile" && this.profileOpen) this.setProfileOpen(false);
    this.closingForSwitch = false;
  }
  setSettingsOpen(open) {
    if (this.settingsOpen === open) return;
    if (open) this.closeModalsForSwitch("settings");
    this.settingsOpen = open;
    this.settingsOverlay.classList.toggle("hidden", !open);
    this.callbacks.onSettingsOpenChange(open);
    if (!open) this.maybeReopenPause();
  }
  setControlsOpen(open) {
    if (this.controlsOpen === open) return;
    if (open) {
      this.closeModalsForSwitch("controls");
      this.syncControlsOverlay();
    }
    this.controlsOpen = open;
    this.controlsOverlay?.classList.toggle("hidden", !open);
    this.callbacks.onControlsOpenChange(open);
    if (!open) this.maybeReopenPause();
  }
  setPauseOpen(open) {
    if (this.pauseOpen === open) return;
    if (open) {
      this.reopenPauseAfterModal = false;
      this.closeModalsForSwitch("pause");
    }
    this.pauseOpen = open;
    this.pauseOverlay.classList.toggle("hidden", !open);
    this.syncPauseButtons();
    this.callbacks.onPauseOpenChange(open);
  }
  togglePause() {
    this.setPauseOpen(!this.pauseOpen);
  }
  setProfileOpen(open) {
    if (this.profileOpen === open) return;
    if (open) this.closeModalsForSwitch("profile");
    this.profileOpen = open;
    this.profileOverlay.classList.toggle("hidden", !open);
    this.pilotSigninError.textContent = "";
    if (open && this.profileTab === "account" && this.pilotAuthSignedIn.classList.contains("auth-hidden")) {
      setTimeout(() => this.pilotCallsignInput.focus(), 40);
    } else if (!open) {
      this.pilotCallsignInput.blur();
      this.pilotPasswordInput.blur();
    }
    this.callbacks.onProfileOpenChange(open);
    if (!open) this.maybeReopenPause();
  }
  setAuthMode(mode) {
    this.authMode = mode;
    const creating = mode === "create";
    this.btnAuthModeSignIn.classList.toggle("active", !creating);
    this.btnAuthModeCreate.classList.toggle("active", creating);
    this.pilotConfirmWrap.classList.toggle("auth-hidden", !creating);
    this.pilotPasswordInput.autocomplete = creating ? "new-password" : "current-password";
    this.btnPilotSignIn.textContent = creating ? "Create account" : "Sign in";
    this.pilotSigninNote.textContent = creating ? "A password locks this callsign. Nobody else can sign in with it, and your scores are saved to the shared leaderboard." : "Sign in with the password you created for this callsign. Scores save to the shared leaderboard while you are signed in.";
    this.pilotSigninError.textContent = "";
  }
  setAuthPending(pending) {
    this.authPending = pending;
    this.btnPilotSignIn.disabled = pending;
    this.btnPilotSignIn.textContent = pending ? "Please wait..." : this.authMode === "create" ? "Create account" : "Sign in";
  }
  setAuthError(message) {
    this.setAuthPending(false);
    this.pilotSigninError.textContent = message;
  }
  setSignedIn(signedIn, callsign = "") {
    this.setAuthPending(false);
    this.pilotAuthSignedOut.classList.toggle("auth-hidden", signedIn);
    this.pilotAuthSignedIn.classList.toggle("auth-hidden", !signedIn);
    this.pilotSessionName.textContent = callsign;
    if (signedIn) {
      this.pilotCallsignInput.value = "";
      this.pilotPasswordInput.value = "";
      this.pilotPasswordConfirm.value = "";
      this.pilotSigninError.textContent = "";
    }
  }
  setMusic(music) {
    this.music = { ...music };
    this.syncMusicControls();
  }
  setAllSound(muted) {
    if (this.allSoundOff === muted) return;
    this.allSoundOff = muted;
    document.querySelectorAll("[data-all-sound]").forEach((btn) => {
      const active = btn.dataset.allSound === "off" === muted;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    const label = document.getElementById("set-all-sound-val");
    if (label) label.textContent = muted ? "Off" : "On";
    this.btnMute.textContent = muted ? "All Sound: Off" : "All Sound: On";
  }
  bindAllSoundControls() {
    document.querySelectorAll("[data-all-sound]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const muted = btn.dataset.allSound === "off";
        if (muted === this.allSoundOff) return;
        this.setAllSound(muted);
        this.callbacks.onSetAllSound(muted);
      });
    });
  }
  bindMusicControls() {
    document.querySelectorAll("[data-music-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.dataset.musicMode;
        if (mode !== "off" && mode !== "ambient" && mode !== "trance" && mode !== "custom") return;
        this.music.mode = mode;
        this.syncMusicControls();
        this.callbacks.onMusicChange({ ...this.music });
      });
    });
    document.querySelectorAll("[data-music-track]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const track = btn.dataset.musicTrack === "glide" ? "glide" : "lift";
        this.music.mode = "trance";
        this.music.track = track;
        this.syncMusicControls();
        this.callbacks.onMusicChange({ ...this.music });
      });
    });
    document.querySelectorAll(".music-volume").forEach((slider) => {
      slider.addEventListener("input", () => {
        this.music.volume = Number(slider.value) / 100;
        this.syncMusicControls();
        this.callbacks.onMusicChange({ ...this.music });
      });
    });
    const fileInput = document.getElementById("music-file-input");
    document.querySelectorAll(".music-file-btn").forEach((btn) => {
      btn.addEventListener("click", () => fileInput?.click());
    });
    fileInput?.addEventListener("change", () => {
      const file = fileInput.files?.[0];
      fileInput.value = "";
      if (!file) return;
      const allowed = /\.(mp3|wav|ogg)$/i.test(file.name);
      if (!allowed) {
        this.showToast("Choose an mp3, wav, or ogg file.", "info");
        return;
      }
      this.music.mode = "custom";
      this.music.fileName = file.name;
      this.syncMusicControls();
      this.callbacks.onMusicFile(file);
    });
    this.syncMusicControls();
  }
  syncMusicControls() {
    const modeLabel = this.music.mode === "off" ? "Off" : this.music.mode === "ambient" ? "Ambient" : this.music.mode === "custom" ? "Custom File" : this.music.track === "glide" ? "Trance \xB7 Glide" : "Trance \xB7 Lift";
    const label = document.getElementById("set-music-val");
    if (label) label.textContent = modeLabel;
    document.querySelectorAll("[data-music-mode]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.musicMode === this.music.mode);
    });
    document.querySelectorAll("[data-music-track]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.musicTrack === this.music.track);
    });
    document.getElementById("title-music-tracks")?.classList.toggle("music-collapsed", this.music.mode !== "trance");
    document.getElementById("set-music-tracks")?.classList.toggle("music-collapsed", this.music.mode !== "trance");
    document.getElementById("title-music-file-row")?.classList.toggle("music-collapsed", this.music.mode !== "custom");
    document.getElementById("set-music-file-row")?.classList.toggle("music-collapsed", this.music.mode !== "custom");
    const fileLabel = this.music.fileName || "Choose the track again \u2014 it stays on this device";
    const titleFile = document.getElementById("title-music-file-name");
    const settingsFile = document.getElementById("set-music-file-name");
    if (titleFile) titleFile.textContent = this.music.fileName || "No track chosen yet";
    if (settingsFile) settingsFile.textContent = this.music.mode === "custom" ? fileLabel : "No track chosen yet";
    const percent = String(Math.round(this.music.volume * 100));
    document.querySelectorAll(".music-volume-val").forEach((el) => {
      el.textContent = `${percent}%`;
    });
    document.querySelectorAll(".music-volume").forEach((slider) => {
      if (document.activeElement === slider) return;
      slider.value = percent;
    });
  }
  setNewBestFlag(isNewBest) {
    this.lastRunWasNewBest = isNewBest;
  }
  syncPilotProfile(pilot, leaderboard, leaderboardOffline = false) {
    this.activePilotCallsign = pilot.callsign;
    this.titlePilotCallsign.textContent = `Pilot: ${pilot.callsign}`;
    this.titlePilotMeta.textContent = `Best ${pilot.stats.highScore} \u2022 Max Combo ${pilot.stats.bestCombo} (${pilot.stats.bestComboMultiplier.toFixed(1)}x) \u2022 ${pilot.stats.totalFlights} Flights`;
    this.btnPilotTop.textContent = `Pilot: ${pilot.callsign}`;
    this.summaryPilotName.textContent = pilot.callsign;
    this.profileActiveName.textContent = pilot.callsign;
    this.profileStatBest.textContent = String(pilot.stats.highScore);
    this.profileStatCombo.textContent = `${pilot.stats.bestCombo} (${pilot.stats.bestComboMultiplier.toFixed(1)}x)`;
    this.profileStatTime.textContent = formatTime(pilot.stats.bestFlightTimeSec);
    this.profileStatFlights.textContent = String(pilot.stats.totalFlights);
    this.profileLeaderboardList.innerHTML = "";
    if (leaderboard.length === 0) {
      const empty = document.createElement("div");
      empty.className = "signin-note";
      empty.textContent = leaderboardOffline ? "The leaderboard could not be loaded. Check your connection and open this logbook again." : "No scores yet. Create an account and fly to claim the first spot.";
      this.profileLeaderboardList.appendChild(empty);
      return;
    }
    for (const entry of leaderboard) {
      const row = document.createElement("div");
      row.className = `lb-row${entry.isCurrent ? " active-pilot" : ""}`;
      const left = document.createElement("div");
      left.className = "lb-left";
      const rank = document.createElement("span");
      rank.className = "lb-rank";
      rank.textContent = `#${entry.rank}`;
      const nameWrap = document.createElement("div");
      nameWrap.className = "lb-name-wrap";
      const nameEl = document.createElement("div");
      nameEl.className = "lb-name";
      nameEl.textContent = entry.callsign;
      if (entry.isCurrent) {
        const tag = document.createElement("span");
        tag.className = "lb-active-tag";
        tag.textContent = "Active";
        nameEl.appendChild(tag);
      }
      const subEl = document.createElement("div");
      subEl.className = "lb-sub";
      subEl.textContent = `Best Combo ${entry.bestCombo} (${entry.bestComboMultiplier.toFixed(1)}x) \u2022 ${formatTime(entry.bestFlightTimeSec)} \u2022 ${entry.totalFlights} flights`;
      nameWrap.appendChild(nameEl);
      nameWrap.appendChild(subEl);
      left.appendChild(rank);
      left.appendChild(nameWrap);
      const right = document.createElement("div");
      right.className = "lb-right";
      const scoreEl = document.createElement("span");
      scoreEl.className = "lb-score";
      scoreEl.textContent = String(entry.highScore);
      right.appendChild(scoreEl);
      row.appendChild(left);
      row.appendChild(right);
      this.profileLeaderboardList.appendChild(row);
    }
  }
  toggleSettings() {
    this.setSettingsOpen(!this.settingsOpen);
  }
  setCombosOpen(open) {
    this.combosOpen = open;
    this.syncCombosButton();
  }
  toggleCombos() {
    this.setCombosOpen(!this.combosOpen);
  }
  syncCombosButton() {
    this.btnCombos.classList.toggle("active", this.combosOpen);
  }
  syncControlsGuide() {
    if (this.settings.controlScheme === "dualsense") {
      this.combosBodyControls.innerHTML = `
        <div class="combos-section">PS5 DualSense Controller</div>
        <div class="combo-row"><span class="combo-name">Kite Steer / Pitch</span><span class="combo-keys"><kbd>L-Stick</kbd> (X Steer / Y Pitch)</span></div>
        <div class="combo-row"><span class="combo-name">3D Pilot Walk / Strafe</span><span class="combo-keys"><kbd>R-Stick</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Sprint Walk</span><span class="combo-keys">Hold <kbd>R3</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Analog Line Pull</span><span class="combo-keys"><kbd>L2</kbd> / <kbd>R2</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Pop Launch / Recovery</span><span class="combo-keys"><kbd>L1</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Rescue Drone</span><span class="combo-keys"><kbd>R1</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Pause / Settings</span><span class="combo-keys"><kbd>Options</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Reset Launch</span><span class="combo-keys"><kbd>Touchpad</kbd> / <kbd>Create</kbd></span></div>
      `;
      this.comboKeyAxel.innerHTML = `<kbd>\u2715</kbd> Cross`;
      this.comboKeyTurtle.innerHTML = `<kbd>\u25B3</kbd> Triangle`;
      this.comboKeyLazy.innerHTML = `Turtle \u2192 <kbd>\u2715</kbd> \u2022 <kbd>D-Pad \u25C4\u25BA</kbd>`;
      this.comboKeyFade.innerHTML = `<kbd>\u25A1</kbd> Square`;
      this.comboKeyStall.innerHTML = `<kbd>\u25CB</kbd> Circle`;
      this.hudControlsHint.textContent = "L-Stick: Kite (Steer/Pitch)  \u2022  R-Stick: Walk (R3 Sprint)  \u2022  \u2715: Axel  \u2022  \u25CB: Snap Stall  \u2022  \u25A1: Fade  \u2022  \u25B3: Turtle  \u2022  L1: Pop/Launch  \u2022  R1: Drone  \u2022  Options: Pause";
      this.titleControlsLegend.innerHTML = "<strong>Active Controls (PS5 DualSense):</strong> <strong>L-Stick</strong> Kite Steer &amp; Pitch \u2022 <strong>R-Stick</strong> 3D Walk (<strong>R3</strong> Sprint) \u2022 <strong>\u2715</strong> Axel \u2022 <strong>\u25CB</strong> Snap Stall \u2022 <strong>\u25A1</strong> Fade \u2022 <strong>\u25B3</strong> Turtle \u2022 <strong>L1</strong> Pop/Launch \u2022 <strong>R1</strong> Drone \u2022 <strong>Options</strong> Pause";
    } else if (this.settings.controlScheme === "symmetric") {
      this.combosBodyControls.innerHTML = `
        <div class="combos-section">Symmetric Two-Handed (Kite &amp; Walk)</div>
        <div class="combo-row"><span class="combo-name">Turn Kite Left / Right</span><span class="combo-keys"><kbd>S</kbd> / <kbd>;</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Walk Fwd (Give)</span><span class="combo-keys"><kbd>W</kbd> / <kbd>P</kbd> / <kbd>\u2191</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Walk Back / 2\xD7 Run</span><span class="combo-keys"><kbd>X</kbd> / <kbd>.</kbd> / <kbd>\u2193</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Walk Left / Right</span><span class="combo-keys"><kbd>A</kbd> / <kbd>'</kbd> \u2022 <kbd>\u2190</kbd><kbd>\u2192</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Sprint Walk</span><span class="combo-keys">Hold <kbd>Shift</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Snap Stall / Pop Lines</span><span class="combo-keys"><kbd>Space</kbd> / <kbd>S</kbd>+<kbd>;</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Drone / Reset / Settings</span><span class="combo-keys"><kbd>T</kbd> / <kbd>R</kbd> / <kbd>Tab</kbd></span></div>
      `;
      this.comboKeyAxel.innerHTML = `<kbd>Q</kbd>`;
      this.comboKeyTurtle.innerHTML = `<kbd>F</kbd>`;
      this.comboKeyLazy.innerHTML = `Turtle \u2192 <kbd>S</kbd> or <kbd>;</kbd>`;
      this.comboKeyFade.innerHTML = `<kbd>E</kbd>`;
      this.comboKeyStall.innerHTML = `<kbd>Space</kbd>`;
      this.hudControlsHint.textContent = "Steer: S / ;  \u2022  Walk: W/P Fwd, X/. Back (2\xD7 Power Run), A/' Strafe  \u2022  Space: Stall/Pop  \u2022  Q: Axel  \u2022  E: Fade  \u2022  F: Turtle  \u2022  T: Drone";
      this.titleControlsLegend.innerHTML = "<strong>Active Controls (Symmetric Two-Handed):</strong> <strong>Steer</strong> S / ; \u2022 <strong>Walk</strong> W/P Fwd, X/. Back (<strong>2\xD7</strong> Power Run), A/' Strafe \u2022 <strong>Space</strong> Stall/Pop \u2022 <strong>Q</strong> Axel \u2022 <strong>E</strong> Fade \u2022 <strong>F</strong> Turtle \u2022 <strong>T</strong> Drone";
    } else if (this.settings.controlScheme === "mouse") {
      this.combosBodyControls.innerHTML = `
        <div class="combos-section">Mouse Flight (Smooth Path &amp; Tricks)</div>
        <div class="combo-row"><span class="combo-name">Steer Kite Path</span><span class="combo-keys"><kbd>Move / Hold LMB</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Walk Fwd / Back (2\xD7 Run)</span><span class="combo-keys"><kbd>W</kbd>/<kbd>S</kbd> \u2022 <kbd>\u2191</kbd>/<kbd>\u2193</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Sidestep L / R</span><span class="combo-keys"><kbd>A</kbd>/<kbd>D</kbd> \u2022 <kbd>\u2190</kbd>/<kbd>\u2192</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Sprint Walk</span><span class="combo-keys">Hold <kbd>Shift</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Pop Launch</span><span class="combo-keys"><kbd>Wheel \u2191</kbd> \u2022 <kbd>Ctrl+Click</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Drone / Reset / Settings</span><span class="combo-keys"><kbd>T</kbd> / <kbd>R</kbd> / <kbd>Tab</kbd></span></div>
      `;
      this.comboKeyAxel.innerHTML = `<kbd>Tap LMB</kbd>`;
      this.comboKeyTurtle.innerHTML = `<kbd>Wheel \u2193</kbd> \u2022 <kbd>Ctrl+Click</kbd>`;
      this.comboKeyLazy.innerHTML = `Turtle \u2192 <kbd>Tap LMB</kbd>`;
      this.comboKeyFade.innerHTML = `<kbd>Mid-Click</kbd> \u2022 <kbd>Shift+LMB</kbd>`;
      this.comboKeyStall.innerHTML = `<kbd>Right-Click</kbd>`;
      this.hudControlsHint.textContent = "Move/Hold LMB: Steer  \u2022  Tap LMB: Axel  \u2022  RMB: Stall  \u2022  MMB/Shift+LMB: Fade  \u2022  Wheel \u2193/\u2191: Turtle/Launch  \u2022  WASD: Walk (2\xD7 S Power Run)  \u2022  T: Drone";
      this.titleControlsLegend.innerHTML = "<strong>Active Controls (Mouse Flight):</strong> <strong>Move / Hold LMB</strong> Steer \u2022 <strong>Tap LMB</strong> Axel \u2022 <strong>RMB</strong> Stall \u2022 <strong>MMB / Shift+LMB</strong> Fade \u2022 <strong>Wheel \u2193/\u2191</strong> Turtle / Launch \u2022 <strong>WASD</strong> Walk (<strong>2\xD7 S</strong> Power Run)";
    } else {
      this.combosBodyControls.innerHTML = `
        <div class="combos-section">Pilot Walk &amp; Dual-Line Handles</div>
        <div class="combo-row"><span class="combo-name">Steer Left / Right</span><span class="combo-keys"><kbd>A</kbd> or <kbd>D</kbd> \u2022 <kbd>\u2190</kbd>/<kbd>\u2192</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Walk Fwd / Back (2\xD7 Run)</span><span class="combo-keys"><kbd>W</kbd> / <kbd>S</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Sidestep Left / Right</span><span class="combo-keys"><kbd>Q</kbd> / <kbd>E</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Sprint Walk</span><span class="combo-keys">Hold <kbd>Shift</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Dual Pull / Flare / Launch</span><span class="combo-keys"><kbd>Space</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Slack Wrist Pop</span><span class="combo-keys"><kbd>F</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Drone / Reset / Settings</span><span class="combo-keys"><kbd>T</kbd> / <kbd>R</kbd> / <kbd>Tab</kbd></span></div>
      `;
      this.comboKeyAxel.innerHTML = `<kbd>F</kbd>+<kbd>A</kbd> or <kbd>D</kbd> \u2022 <kbd>1</kbd>/<kbd>2</kbd>`;
      this.comboKeyTurtle.innerHTML = `Tap <kbd>F</kbd> \u2022 <kbd>3</kbd>`;
      this.comboKeyLazy.innerHTML = `Turtle \u2192 <kbd>A</kbd> or <kbd>D</kbd> \u2022 <kbd>5</kbd>`;
      this.comboKeyFade.innerHTML = `<kbd>4</kbd>`;
      this.comboKeyStall.innerHTML = `Fast \u2192 <kbd>Space</kbd>`;
      this.hudControlsHint.textContent = "A/D: Steer  \u2022  W/S: Walk (2\xD7 S Power Run)  \u2022  Q/E: Sidestep  \u2022  Space: Pull/Flare  \u2022  F+A/D: Axel  \u2022  1\u20135: Tricks  \u2022  T: Drone  \u2022  R: Reset";
      this.titleControlsLegend.innerHTML = "<strong>Active Controls (Standard):</strong> <strong>A/D</strong> Steer \u2022 <strong>W/S</strong> Walk (<strong>2\xD7 S</strong> Power Run) \u2022 <strong>Q/E</strong> Sidestep \u2022 <strong>Space</strong> Pull/Flare \u2022 <strong>F + A/D</strong> Axel (<strong>1\u20135</strong> Tricks) \u2022 <strong>Esc</strong> Pause \u2022 <strong>Tab</strong> Settings";
    }
    this.syncControlsOverlay();
  }
  syncControlsOverlay() {
    if (!this.controlsFlightList || !this.controlsTricksList) return;
    const scheme = this.settings.controlScheme;
    const schemeLabel = scheme === "dualsense" ? "PS5 DualSense" : scheme === "symmetric" ? "Symmetric Two-Handed" : scheme === "mouse" ? "Mouse Flight" : "Standard Keyboard";
    if (this.controlsOverlaySub) {
      this.controlsOverlaySub.textContent = `Active preset: ${schemeLabel}. Switch presets below or in Settings.`;
    }
    this.controlsOverlay?.querySelectorAll("#controls-scheme-row [data-scheme]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.scheme === scheme);
    });
    let flight = [];
    let tricks = [];
    if (scheme === "dualsense") {
      flight = [
        { name: "Steer / Pitch", desc: "Fly the kite across the wind window.", keys: "<kbd>L-Stick</kbd>" },
        { name: "Walk / Strafe", desc: "Move the pilot on the ground.", keys: "<kbd>R-Stick</kbd> \u2022 <kbd>R3</kbd> Sprint" },
        { name: "Line Pull", desc: "Analog tension on each handle.", keys: "<kbd>L2</kbd> / <kbd>R2</kbd>" },
        { name: "Pop / Launch", desc: "Recover or pop the kite up.", keys: "<kbd>L1</kbd>" },
        { name: "Rescue Drone", desc: "Untangle or recover a crash.", keys: "<kbd>R1</kbd>" },
        { name: "Reset Launch", desc: "Fresh kite at the launch spot.", keys: "<kbd>Touchpad</kbd>" }
      ];
      tricks = [
        { name: "Axel 360\xB0", desc: "Flat belly spin after a stall.", keys: "<kbd>\u2715</kbd> Cross" },
        { name: "Snap Stall", desc: "Dump air and park nose up.", keys: "<kbd>\u25CB</kbd> Circle" },
        { name: "Fade", desc: "Belly up, nose toward you.", keys: "<kbd>\u25A1</kbd> Square" },
        { name: "Turtle", desc: "Belly up, nose away \u2014 hold.", keys: "<kbd>\u25B3</kbd> Triangle" },
        { name: "Lazy Susan", desc: "Full spin while turtled.", keys: "Turtle \u2192 <kbd>\u2715</kbd> or <kbd>D-Pad</kbd>" },
        { name: "Power Dive / 360", desc: "Carve hard through the power zone.", keys: "Center window + carve" }
      ];
    } else if (scheme === "symmetric") {
      flight = [
        { name: "Turn Kite", desc: "Left / right handle turns.", keys: "<kbd>S</kbd> / <kbd>;</kbd>" },
        { name: "Walk Forward", desc: "Give ground toward the kite.", keys: "<kbd>W</kbd> / <kbd>P</kbd> / <kbd>\u2191</kbd>" },
        { name: "Walk Back / Power Run", desc: "Gain ground; double-tap for a burst.", keys: "<kbd>X</kbd> / <kbd>.</kbd> / <kbd>\u2193</kbd>" },
        { name: "Strafe", desc: "Sidestep left / right.", keys: `<kbd>A</kbd> / <kbd>'</kbd> \u2022 <kbd>\u2190</kbd><kbd>\u2192</kbd>` },
        { name: "Sprint", desc: "Hold to walk faster.", keys: "Hold <kbd>Shift</kbd>" },
        { name: "Drone / Reset", desc: "Rescue or relaunch.", keys: "<kbd>T</kbd> / <kbd>R</kbd>" }
      ];
      tricks = [
        { name: "Axel 360\xB0", desc: "Flat belly spin after a stall.", keys: "<kbd>Q</kbd>" },
        { name: "Snap Stall", desc: "Dump air and park nose up.", keys: "<kbd>Space</kbd> / <kbd>S</kbd>+<kbd>;</kbd>" },
        { name: "Fade", desc: "Belly up, nose toward you.", keys: "<kbd>E</kbd>" },
        { name: "Turtle", desc: "Belly up, nose away \u2014 hold.", keys: "<kbd>F</kbd>" },
        { name: "Lazy Susan", desc: "Full spin while turtled.", keys: "Turtle \u2192 <kbd>S</kbd> or <kbd>;</kbd>" },
        { name: "Power Dive / 360", desc: "Carve hard through the power zone.", keys: "Center window + carve" }
      ];
    } else if (scheme === "mouse") {
      flight = [
        { name: "Steer Path", desc: "Guide the kite with the pointer.", keys: "<kbd>Move</kbd> / Hold <kbd>LMB</kbd>" },
        { name: "Walk", desc: "Give / gain ground; double-tap S for power run.", keys: "<kbd>W</kbd>/<kbd>S</kbd> \u2022 <kbd>\u2191</kbd>/<kbd>\u2193</kbd>" },
        { name: "Sidestep", desc: "Strafe left / right.", keys: "<kbd>A</kbd>/<kbd>D</kbd> \u2022 <kbd>\u2190</kbd>/<kbd>\u2192</kbd>" },
        { name: "Sprint", desc: "Hold to walk faster.", keys: "Hold <kbd>Shift</kbd>" },
        { name: "Pop Launch", desc: "Pop the kite into flight.", keys: "<kbd>Wheel \u2191</kbd> \u2022 <kbd>Ctrl+Click</kbd>" },
        { name: "Drone / Reset", desc: "Rescue or relaunch.", keys: "<kbd>T</kbd> / <kbd>R</kbd>" }
      ];
      tricks = [
        { name: "Axel 360\xB0", desc: "Flat belly spin after a stall.", keys: "<kbd>Tap LMB</kbd>" },
        { name: "Snap Stall", desc: "Dump air and park nose up.", keys: "<kbd>Right-Click</kbd>" },
        { name: "Fade", desc: "Belly up, nose toward you.", keys: "<kbd>Mid-Click</kbd> \u2022 <kbd>Shift+LMB</kbd>" },
        { name: "Turtle", desc: "Belly up, nose away \u2014 hold.", keys: "<kbd>Wheel \u2193</kbd> \u2022 <kbd>Ctrl+Click</kbd>" },
        { name: "Lazy Susan", desc: "Full spin while turtled.", keys: "Turtle \u2192 <kbd>Tap LMB</kbd>" },
        { name: "Power Dive / 360", desc: "Carve hard through the power zone.", keys: "Center window + carve" }
      ];
    } else {
      flight = [
        { name: "Steer", desc: "Turn the kite left / right.", keys: "<kbd>A</kbd> / <kbd>D</kbd> \u2022 <kbd>\u2190</kbd>/<kbd>\u2192</kbd>" },
        { name: "Walk", desc: "Give / gain ground; double-tap S for power run.", keys: "<kbd>W</kbd> / <kbd>S</kbd>" },
        { name: "Sidestep", desc: "Strafe left / right.", keys: "<kbd>Q</kbd> / <kbd>E</kbd>" },
        { name: "Sprint", desc: "Hold to walk faster.", keys: "Hold <kbd>Shift</kbd>" },
        { name: "Pull / Flare / Launch", desc: "Dual-line pull and recoveries.", keys: "<kbd>Space</kbd>" },
        { name: "Slack Wrist Pop", desc: "Pop slack into the lines.", keys: "<kbd>F</kbd>" },
        { name: "Drone / Reset", desc: "Rescue or relaunch.", keys: "<kbd>T</kbd> / <kbd>R</kbd>" }
      ];
      tricks = [
        { name: "Axel 360\xB0", desc: "Flat belly spin after a stall.", keys: "<kbd>F</kbd>+<kbd>A</kbd> or <kbd>D</kbd> \u2022 <kbd>1</kbd>/<kbd>2</kbd>" },
        { name: "Snap Stall", desc: "Dump air and park nose up.", keys: "Fast flight \u2192 <kbd>Space</kbd>" },
        { name: "Fade", desc: "Belly up, nose toward you.", keys: "<kbd>4</kbd>" },
        { name: "Turtle", desc: "Belly up, nose away \u2014 hold \u22652s.", keys: "Tap <kbd>F</kbd> \u2022 <kbd>3</kbd>" },
        { name: "Lazy Susan", desc: "Full spin while turtled.", keys: "Turtle \u2192 <kbd>A</kbd> or <kbd>D</kbd> \u2022 <kbd>5</kbd>" },
        { name: "Power Dive / 360", desc: "Carve hard through the power zone.", keys: "Center window + carve" }
      ];
    }
    const renderRows = (rows) => rows.map(
      (r) => `<div class="controls-trick-row">
            <div><span class="controls-trick-name">${r.name}</span><span class="controls-trick-desc">${r.desc}</span></div>
            <div class="controls-trick-keys">${r.keys}</div>
          </div>`
    ).join("");
    this.controlsFlightList.innerHTML = renderRows(flight);
    this.controlsTricksList.innerHTML = renderRows(tricks);
  }
  syncSettingsControls() {
    this.setLevelVal.textContent = LEVEL_SPECS[this.selectedLevel].name;
    this.btnLocation.textContent = this.selectedLevel === "beach" ? "Beach" : this.selectedLevel === "summit" ? "Summit" : "Pass";
    this.btnLocation.classList.toggle("active", this.selectedLevel !== "pass");
    this.setWindSlider.value = String(this.settings.practiceWindMph);
    this.setWindVal.textContent = `${Math.round(this.settings.practiceWindMph)} mph`;
    const scheme = this.settings.controlScheme;
    this.setSchemeVal.textContent = scheme === "dualsense" ? "PS5 DualSense" : scheme === "symmetric" ? "Symmetric Two-Handed" : scheme === "mouse" ? "Mouse Flight" : "Standard Keyboard";
    if (scheme === "dualsense") {
      this.setSchemeDesc.innerHTML = `<div class="scheme-bindings-box">
          <div class="scheme-hand-card">
            <div class="scheme-hand-title">Dual Sticks &amp; Triggers</div>
            <div><kbd>L-Stick</kbd> Kite Steer (X) &amp; Pitch/Pull (Y)</div>
            <div><kbd>R-Stick</kbd> 3D Pilot Walk / Strafe \u2022 <kbd>R3</kbd> Sprint</div>
            <div><kbd>L2</kbd>/<kbd>R2</kbd> Analog Handle Pull \u2022 <kbd>D-Pad U/D</kbd> Pitch Trim</div>
          </div>
          <div class="scheme-hand-card">
            <div class="scheme-hand-title">Dedicated Trick &amp; Action Buttons</div>
            <div><kbd>\u2715</kbd> Axel \u2022 <kbd>\u25CB</kbd> Snap Stall \u2022 <kbd>\u25A1</kbd> Fade \u2022 <kbd>\u25B3</kbd> Turtle</div>
            <div><kbd>L1</kbd> Pop Launch / Recovery \u2022 <kbd>R1</kbd> Rescue Drone</div>
            <div><kbd>Options</kbd> Pause / Settings \u2022 <kbd>Touchpad</kbd> Reset Launch</div>
          </div>
        </div>
        <div class="stat-sub" style="margin-top:4px;">Connect your PS5 DualSense via USB-C or Bluetooth \u2014 Left Stick flies the kite, Right Stick walks your pilot, and every trick has a dedicated button. Keyboard fallback remains active.</div>`;
    } else if (scheme === "symmetric") {
      this.setSchemeDesc.innerHTML = `<div class="scheme-bindings-box">
          <div class="scheme-hand-card">
            <div class="scheme-hand-title">Left Hand</div>
            <div><kbd>W</kbd> / <kbd>X</kbd> Walk Fwd / Back</div>
            <div><kbd>A</kbd> Walk Left \u2022 <kbd>S</kbd> Turn Kite Left</div>
          </div>
          <div class="scheme-hand-card">
            <div class="scheme-hand-title">Right Hand</div>
            <div><kbd>P</kbd> / <kbd>.</kbd> Walk Fwd / Back</div>
            <div><kbd>'</kbd> Walk Right \u2022 <kbd>;</kbd> Turn Kite Right</div>
          </div>
        </div>
        <div class="stat-sub" style="margin-top:4px;"><strong>Arrows:</strong> Walk Only (<kbd>\u2191</kbd><kbd>\u2193</kbd><kbd>\u2190</kbd><kbd>\u2192</kbd>) \u2022 <kbd>Shift</kbd> Sprint \u2022 <strong>Tricks:</strong> <kbd>Space</kbd> Snap Stall/Pop \u2022 <kbd>Q</kbd> Axel 360\xB0 \u2022 <kbd>E</kbd> Fade \u2022 <kbd>F</kbd> Turtle \u2022 <kbd>T</kbd> Drone \u2022 <kbd>R</kbd> Reset</div>`;
    } else if (scheme === "mouse") {
      this.setSchemeDesc.innerHTML = `<div class="scheme-bindings-box">
          <div class="scheme-hand-card">
            <div class="scheme-hand-title">Mouse Path &amp; Click Tricks</div>
            <div><kbd>Move / Hold LMB</kbd> Smooth Kite Steering</div>
            <div><kbd>Tap LMB</kbd> Axel \u2022 <kbd>RMB</kbd> Snap Stall \u2022 <kbd>MMB</kbd>/<kbd>Shift+LMB</kbd> Fade</div>
            <div><kbd>Wheel \u2193</kbd>/<kbd>\u2191</kbd> (or <kbd>Ctrl+Click</kbd>) Turtle / Pop Launch</div>
          </div>
          <div class="scheme-hand-card">
            <div class="scheme-hand-title">One-Hand 3D Pilot Walk</div>
            <div><kbd>W</kbd>/<kbd>S</kbd> or <kbd>\u2191</kbd>/<kbd>\u2193</kbd> Give / Gain Ground</div>
            <div><kbd>A</kbd>/<kbd>D</kbd> or <kbd>\u2190</kbd>/<kbd>\u2192</kbd> Sidestep \u2022 <kbd>Shift</kbd> Sprint</div>
            <div><kbd>T</kbd> Drone \u2022 <kbd>R</kbd> Reset \u2022 <kbd>Space</kbd> Flare</div>
          </div>
        </div>
        <div class="stat-sub" style="margin-top:4px;">Move or hold Left-Click to smoothly guide the kite across the wind window \u2014 quick-tap Left-Click for a clean Axel, while walking with WASD or Arrow keys.</div>`;
    } else {
      this.setSchemeDesc.innerHTML = `<div class="scheme-bindings-box">
          <div class="scheme-hand-card">
            <div class="scheme-hand-title">Kite Handles</div>
            <div><kbd>A</kbd> / <kbd>D</kbd> or <kbd>\u2190</kbd>/<kbd>\u2192</kbd> Steer</div>
            <div><kbd>Space</kbd> Dual Pull \u2022 <kbd>F</kbd> Slack Pop</div>
          </div>
          <div class="scheme-hand-card">
            <div class="scheme-hand-title">Pilot Movement</div>
            <div><kbd>W</kbd>/<kbd>S</kbd> Walk \u2022 <kbd>Q</kbd>/<kbd>E</kbd> Sidestep</div>
            <div><kbd>Shift</kbd> Sprint \u2022 <kbd>1\u20135</kbd> Quick Tricks</div>
          </div>
        </div>`;
    }
    this.setLengthVal.textContent = LINE_LENGTH_SPECS[this.selectedLength].label;
    this.setWeightVal.textContent = LINE_SPECS[this.selectedLine].name;
    this.setSensSlider.value = String(this.settings.steerSensitivity);
    this.setSensVal.textContent = `${this.settings.steerSensitivity.toFixed(2)}x`;
    this.setDeadzoneSlider.value = String(this.settings.deadzone);
    this.setDeadzoneVal.textContent = this.settings.deadzone.toFixed(2);
    this.setInvertBtn.textContent = this.settings.invertPitch ? "On" : "Off";
    this.setBridleSlider.value = String(this.settings.bridlePresetDeg);
    this.setBridleVal.textContent = `${Math.round(this.settings.bridlePresetDeg)}\xB0`;
    document.querySelectorAll(".preset-btn[data-level]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.level === this.selectedLevel);
    });
    document.querySelectorAll(".preset-btn[data-scheme]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.scheme === this.settings.controlScheme);
    });
    document.querySelectorAll(".line-card[data-scheme]").forEach((card) => {
      card.classList.toggle("selected", card.dataset.scheme === this.settings.controlScheme);
    });
    document.querySelectorAll(".preset-btn[data-bridle]").forEach((btn) => {
      const deg = parseInt(btn.dataset.bridle ?? "24", 10);
      btn.classList.toggle("active", Math.round(this.settings.bridlePresetDeg) === deg);
    });
    document.querySelectorAll(".preset-btn[data-length]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.length === this.selectedLength);
    });
    document.querySelectorAll(".preset-btn[data-weight]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.weight === this.selectedLine);
    });
  }
  setGameMode(mode, stageIndex = this.progressiveStageIndex, highestUnlocked = this.progressiveHighestUnlocked, tourCompleted = this.progressiveTourCompleted) {
    this.gameMode = mode;
    this.progressiveStageIndex = Math.max(0, Math.min(PROGRESSIVE_STAGES.length - 1, stageIndex));
    this.progressiveHighestUnlocked = Math.max(0, Math.min(PROGRESSIVE_STAGES.length - 1, highestUnlocked));
    this.progressiveTourCompleted = tourCompleted;
    if (mode === "progressive") {
      this.selectedLevel = PROGRESSIVE_STAGES[this.progressiveStageIndex].levelId;
    }
    this.renderLevelCards(this.titleLevelGrid);
    this.syncModeUi();
    this.syncSettingsControls();
  }
  syncModeUi() {
    const isProg = this.gameMode === "progressive";
    this.btnModeRegular.classList.toggle("active", !isProg);
    this.btnModeProgressive.classList.toggle("active", isProg);
    this.titleLocationLabel.textContent = isProg ? "1. Progressive Tour Stage (Beat Each Wind Tier Without Snapping or Crashing)" : "1. Location / Flying Spot (Free Fly)";
    if (isProg) {
      const stage = PROGRESSIVE_STAGES[this.progressiveStageIndex];
      this.btnStart.textContent = `Start Stage ${stage.stageNumber}: ${stage.shortName}`;
    } else {
      this.btnStart.textContent = "Launch Kite";
    }
    this.syncLineAdvisor();
  }
  getExpectedWindRange(forNextStage = false) {
    if (this.gameMode === "progressive") {
      const idx = forNextStage ? Math.min(PROGRESSIVE_STAGES.length - 1, this.progressiveStageIndex + 1) : this.progressiveStageIndex;
      const stage = PROGRESSIVE_STAGES[idx];
      return { minMph: stage.windMinMph, maxMph: stage.windMaxMph };
    }
    if (this.selectedLevel === "summit") {
      const w = Math.round(this.settings.practiceWindMph);
      return { minMph: Math.max(5, w - 1), maxMph: Math.min(25, w + 1) };
    }
    const spec = LEVEL_SPECS[this.selectedLevel];
    return { minMph: spec.windMinMph, maxMph: spec.windMaxMph };
  }
  syncLineAdvisor() {
    const { minMph, maxMph } = this.getExpectedWindRange(false);
    const advice = evaluateLineWindMatch(minMph, maxMph, this.selectedLine);
    this.titleLineAdvisor.className = `line-advisor-bar ${advice.status}`;
    this.titleAdvisorBadge.textContent = advice.badge;
    this.titleAdvisorText.textContent = advice.message;
    const forNext = this.gameMode === "progressive" && this.lastProgressiveStatus === "stage_complete";
    const goRange = this.getExpectedWindRange(forNext);
    const goAdvice = evaluateLineWindMatch(goRange.minMph, goRange.maxMph, this.selectedLine);
    this.gameoverLineAdvisor.className = `line-advisor-bar ${goAdvice.status}`;
    this.gameoverAdvisorBadge.textContent = goAdvice.badge;
    const prefix = forNext ? `Next (${PROGRESSIVE_STAGES[Math.min(2, this.progressiveStageIndex + 1)].shortName}): ` : "";
    this.gameoverAdvisorText.textContent = `${prefix}${goAdvice.message}`;
  }
  setSelectedLevel(levelId) {
    this.selectedLevel = levelId;
    if (this.gameMode === "regular") {
      this.syncCardSelection(this.titleLevelGrid, "level", levelId);
    }
    this.syncLineAdvisor();
    this.syncSettingsControls();
  }
  setSelectedLine(weight) {
    this.selectedLine = weight;
    this.syncCardSelection(this.titleLineGrid, "line", weight);
    this.syncCardSelection(this.gameoverLineGrid, "line", weight);
    this.syncLineAdvisor();
    this.syncSettingsControls();
  }
  setSelectedLength(lengthId) {
    this.selectedLength = lengthId;
    this.syncCardSelection(this.titleLengthGrid, "length", lengthId);
    this.syncCardSelection(this.gameoverLengthGrid, "length", lengthId);
    this.syncSettingsControls();
  }
  renderLevelCards(container) {
    container.innerHTML = "";
    if (this.gameMode === "progressive") {
      PROGRESSIVE_STAGES.forEach((stage, idx) => {
        const unlocked = idx <= this.progressiveHighestUnlocked;
        const cleared = idx < this.progressiveHighestUnlocked || idx === 2 && this.progressiveTourCompleted;
        const selected = idx === this.progressiveStageIndex;
        const card = document.createElement("button");
        card.type = "button";
        card.className = `line-card${selected ? " selected" : ""}${!unlocked ? " stage-locked" : ""}`;
        card.dataset.stage = String(idx);
        card.disabled = !unlocked;
        const tagHtml = cleared ? '<span class="stage-status-tag cleared">Cleared \u2713</span>' : !unlocked ? '<span class="stage-status-tag locked">Locked</span>' : "";
        card.innerHTML = `
          <div class="line-card-title">Stage ${stage.stageNumber}: ${stage.shortName}${tagHtml}</div>
          <div class="line-card-badge">${stage.windLabel} \u2022 ${stage.targetScore.toLocaleString()} pts \u2022 ${formatTime(stage.timeLimitSec)}</div>
          <div class="line-card-desc">${stage.description}</div>
        `;
        card.addEventListener("click", () => {
          if (!unlocked) return;
          this.progressiveStageIndex = idx;
          this.selectedLevel = stage.levelId;
          this.renderLevelCards(this.titleLevelGrid);
          this.syncModeUi();
          this.callbacks.onSelectMode("progressive", idx);
        });
        container.appendChild(card);
      });
      return;
    }
    const order = ["summit", "pass", "beach"];
    for (const id of order) {
      const spec = LEVEL_SPECS[id];
      const card = document.createElement("button");
      card.type = "button";
      card.className = `line-card${id === this.selectedLevel ? " selected" : ""}`;
      card.dataset.level = id;
      card.innerHTML = `
        <div class="line-card-title">${spec.name}</div>
        <div class="line-card-badge">${spec.badge} \u2022 ${spec.windRangeLabel}</div>
        <div class="line-card-desc">${spec.description}</div>
      `;
      card.addEventListener("click", () => {
        this.setSelectedLevel(id);
        this.callbacks.onSelectLevel(id);
      });
      container.appendChild(card);
    }
  }
  renderLengthCards(container) {
    container.innerHTML = "";
    const order = ["short", "standard", "long"];
    for (const id of order) {
      const spec = LINE_LENGTH_SPECS[id];
      const card = document.createElement("button");
      card.type = "button";
      card.className = `line-card${id === this.selectedLength ? " selected" : ""}`;
      card.dataset.length = id;
      card.innerHTML = `
        <div class="line-card-title">${spec.label}</div>
        <div class="line-card-badge">${spec.badge}</div>
        <div class="line-card-desc">${spec.description}</div>
      `;
      card.addEventListener("click", () => {
        this.setSelectedLength(id);
        this.callbacks.onSelectLength(id);
      });
      container.appendChild(card);
    }
  }
  renderLineCards(container) {
    container.innerHTML = "";
    const order = ["light", "medium", "heavy"];
    for (const id of order) {
      const spec = LINE_SPECS[id];
      const card = document.createElement("button");
      card.type = "button";
      card.className = `line-card${id === this.selectedLine ? " selected" : ""}`;
      card.dataset.line = id;
      card.innerHTML = `
        <div class="line-card-title">${spec.name}</div>
        <div class="line-card-badge">${spec.weightLabel}</div>
        <div class="line-card-desc">${spec.description}</div>
      `;
      card.addEventListener("click", () => {
        this.setSelectedLine(id);
        this.callbacks.onSelectLine(id);
      });
      container.appendChild(card);
    }
  }
  syncCardSelection(container, dataAttr, selectedVal) {
    const cards = container.querySelectorAll(".line-card");
    cards.forEach((c) => {
      c.classList.toggle("selected", c.dataset[dataAttr] === selectedVal);
    });
  }
  showToast(message, tone = "info") {
    this.hudToastText.textContent = message;
    this.hudToast.className = `alert-pill ${tone}`;
    this.hudToast.style.display = "inline-flex";
    this.toastTimer = 2.8;
  }
  update(t, dt) {
    const isPlaying = t.screen === "playing";
    const isProg = t.gameMode === "progressive";
    const anyModal = this.settingsOpen || this.profileOpen || this.controlsOpen;
    if (this.progressiveHighestUnlocked !== t.progressiveHighestUnlocked || this.progressiveTourCompleted !== t.progressiveTourCompleted || this.gameMode !== t.gameMode || this.progressiveStageIndex !== t.progressiveStageIndex) {
      this.gameMode = t.gameMode;
      this.progressiveStageIndex = t.progressiveStageIndex;
      this.progressiveHighestUnlocked = t.progressiveHighestUnlocked;
      this.progressiveTourCompleted = t.progressiveTourCompleted;
      this.renderLevelCards(this.titleLevelGrid);
      this.syncModeUi();
    }
    const prevProgStatus = this.lastProgressiveStatus;
    this.lastProgressiveStatus = t.progressiveStatus;
    if (prevProgStatus !== t.progressiveStatus) {
      this.syncLineAdvisor();
    }
    this.titleOverlay.classList.toggle("hidden", t.screen !== "title" || anyModal);
    this.gameoverOverlay.classList.toggle("hidden", t.screen !== "gameover" || anyModal);
    this.combosPanel.classList.toggle(
      "hidden",
      !isPlaying || anyModal || this.hudChromeHidden || !this.combosOpen
    );
    this.hudTelemetry.style.visibility = t.screen === "title" ? "hidden" : "visible";
    this.hudBottom.style.visibility = isPlaying && !this.hudChromeHidden ? "visible" : "hidden";
    this.hudProgressiveBar.classList.toggle("visible", isPlaying && isProg && !anyModal);
    const showActionBtns = isPlaying && !this.hudChromeHidden;
    this.btnPilotTop.style.display = showActionBtns ? "inline-block" : "none";
    if (this.btnLeaderboardTop) this.btnLeaderboardTop.style.display = showActionBtns ? "inline-block" : "none";
    if (this.btnControlsTop) this.btnControlsTop.style.display = showActionBtns ? "inline-block" : "none";
    if (this.btnHideUi) this.btnHideUi.style.display = showActionBtns ? "inline-block" : "none";
    this.btnLocation.style.display = showActionBtns && !isProg ? "inline-block" : "none";
    this.btnSetup.style.display = showActionBtns ? "inline-block" : "none";
    this.btnResetLaunch.style.display = showActionBtns ? "inline-block" : "none";
    this.btnResetLaunch.textContent = isProg ? "Retry [R]" : "Reset [R]";
    this.btnCombos.style.display = showActionBtns ? "inline-block" : "none";
    this.btnDroneTop.style.display = showActionBtns ? "inline-block" : "none";
    if (this.btnPause) this.btnPause.style.display = showActionBtns ? "inline-block" : "none";
    this.btnSettings.style.display = showActionBtns ? "inline-block" : "none";
    this.btnMute.style.display = showActionBtns ? "inline-block" : "none";
    this.hudFlyChrome?.classList.toggle(
      "visible",
      isPlaying && (!anyModal || this.pauseOpen)
    );
    if (!isPlaying && this.pauseOpen) {
      this.setPauseOpen(false);
    }
    if (!isPlaying && this.controlsOpen) {
      this.setControlsOpen(false);
    }
    const needsDrone = t.kiteStatus === "tangled" || t.kiteStatus === "crashed" || t.kiteStatus === "snapped" || t.lineSnagged && t.snagSeverity === "deep";
    this.btnDroneTop.classList.toggle("drone-ready", needsDrone);
    this.setAllSound(t.muted);
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.hudToast.style.display = "none";
      }
    }
    if (t.screen === "gameover") {
      const stage = PROGRESSIVE_STAGES[t.progressiveStageIndex];
      this.gameoverNewBest.style.display = this.lastRunWasNewBest ? "inline-block" : "none";
      this.summaryPilotName.textContent = this.activePilotCallsign;
      this.summaryTime.textContent = `${formatTime(t.flightTimeSec)} \u2022 ${t.bestCombo}x (${t.bestComboMultiplier.toFixed(1)}x)`;
      this.summaryFeats.textContent = `${t.gatesCleared} Rings \u2022 ${t.goldenBirdsHit} Gold Birds \u2022 ${t.tricksCount} Tricks \u2022 ${t.landingsCount} Landings \u2022 ${t.crashesCount} Crashes`;
      this.hudAlert.style.display = "none";
      if (isProg && t.progressiveStatus === "stage_complete") {
        const nextStage = PROGRESSIVE_STAGES[Math.min(PROGRESSIVE_STAGES.length - 1, t.progressiveStageIndex + 1)];
        this.gameoverStageBadge.className = "stage-result-badge complete";
        this.gameoverStageBadge.textContent = `Stage ${stage.stageNumber} of 3 Cleared!`;
        this.gameoverTitle.textContent = `Stage ${stage.stageNumber} Complete!`;
        this.gameoverReason.textContent = t.statusReason;
        this.gameoverHintBox.classList.remove("visible");
        this.summaryScore.textContent = `${t.score.toLocaleString()} / ${t.stageTargetScore.toLocaleString()}`;
        this.summaryBestLabel.textContent = "Time Remaining";
        this.summaryBest.textContent = formatTime(t.stageTimeRemainingSec);
        this.btnNextStage.style.display = "inline-block";
        this.btnNextStage.textContent = `Next: Stage ${nextStage.stageNumber} (${nextStage.shortName}) \u2192`;
        this.btnDroneGameover.style.display = "none";
        this.btnRelaunch.textContent = `Replay Stage ${stage.stageNumber}`;
        this.gameoverSwapLabel.textContent = `Rig Line Set for Stage ${nextStage.stageNumber} (${nextStage.windLabel})`;
      } else if (isProg && t.progressiveStatus === "tour_complete") {
        this.gameoverStageBadge.className = "stage-result-badge complete";
        this.gameoverStageBadge.textContent = "3-Stage Progressive Tour Complete!";
        this.gameoverTitle.textContent = "Tour Complete!";
        this.gameoverReason.textContent = t.statusReason;
        this.gameoverHintBox.classList.remove("visible");
        this.summaryScore.textContent = `${t.score.toLocaleString()} / ${t.stageTargetScore.toLocaleString()}`;
        this.summaryBestLabel.textContent = "Time Remaining";
        this.summaryBest.textContent = formatTime(t.stageTimeRemainingSec);
        this.btnNextStage.style.display = "none";
        this.btnDroneGameover.style.display = "none";
        this.btnRelaunch.textContent = "Play Tour Again";
        this.gameoverSwapLabel.textContent = "Swap Line Set Before Next Flight";
      } else if (isProg && t.progressiveStatus === "stage_failed") {
        this.gameoverStageBadge.className = "stage-result-badge failed";
        this.gameoverStageBadge.textContent = `Stage ${stage.stageNumber} Failed \u2022 ${stage.shortName}`;
        this.gameoverTitle.textContent = "Stage Failed";
        this.gameoverReason.textContent = t.statusReason;
        if (t.stageFailHint) {
          this.gameoverHintBox.textContent = t.stageFailHint;
          this.gameoverHintBox.classList.add("visible");
        } else {
          this.gameoverHintBox.classList.remove("visible");
        }
        this.summaryScore.textContent = `${t.score.toLocaleString()} / ${t.stageTargetScore.toLocaleString()}`;
        this.summaryBestLabel.textContent = "Time Remaining";
        this.summaryBest.textContent = formatTime(t.stageTimeRemainingSec);
        this.btnNextStage.style.display = "none";
        this.btnDroneGameover.style.display = "none";
        this.btnRelaunch.textContent = `Retry Stage ${stage.stageNumber}`;
        this.gameoverSwapLabel.textContent = `Adjust Line Set for Stage ${stage.stageNumber} (${stage.windLabel})`;
      } else {
        this.gameoverStageBadge.className = "stage-result-badge";
        this.gameoverTitle.textContent = "Line Snapped!";
        this.gameoverReason.textContent = t.statusReason;
        this.gameoverHintBox.classList.remove("visible");
        this.summaryScore.textContent = String(t.score);
        this.summaryBestLabel.textContent = "Personal Best";
        this.summaryBest.textContent = String(t.bestScore);
        this.btnNextStage.style.display = "none";
        this.btnDroneGameover.style.display = "inline-block";
        this.btnRelaunch.textContent = "Relaunch Fresh Kite";
        this.gameoverSwapLabel.textContent = "Or Swap Fixed Line Set Before Relaunch";
      }
      return;
    }
    if (!isPlaying) {
      this.hudAlert.style.display = "none";
      return;
    }
    if (isProg) {
      const stage = PROGRESSIVE_STAGES[t.progressiveStageIndex];
      const pctGoal = Math.min(100, Math.round(t.score / Math.max(1, t.stageTargetScore) * 100));
      this.progStageTitle.textContent = `Stage ${stage.stageNumber}/3 \u2022 ${stage.shortName}`;
      this.progWindTag.textContent = `Wind ${t.windSpeedMph.toFixed(1)} mph`;
      this.progScoreText.textContent = `${t.score.toLocaleString()} / ${t.stageTargetScore.toLocaleString()} pts`;
      this.progTimerText.textContent = formatTime(t.stageTimeRemainingSec);
      this.progTimerText.className = t.stageTimeRemainingSec <= 15 ? "prog-timer-text danger" : t.stageTimeRemainingSec <= 30 ? "prog-timer-text warn" : "prog-timer-text";
      this.progFill.style.width = `${pctGoal}%`;
    }
    this.hudScore.textContent = String(t.score);
    if (t.comboCount > 1 && t.comboTimer > 0) {
      this.hudCombo.style.display = "inline-block";
      this.hudCombo.textContent = `${t.comboMultiplier.toFixed(1)}x`;
    } else {
      this.hudCombo.style.display = "none";
    }
    this.hudBest.textContent = `${this.activePilotCallsign} \u2022 Best ${t.bestScore} \u2022 ${formatTime(t.flightTimeSec)}`;
    this.hudAirspeed.textContent = `${t.airspeedKts.toFixed(1)} kt`;
    const stateTag = t.axelState === "spinning" ? "AXEL" : t.turtleState === "active" ? "TURTLE" : t.kiteStatus === "stalled" ? "STALL" : t.kiteStatus === "crashed" ? "CRASHED" : t.kiteStatus === "landed" ? "LANDED" : t.kiteStatus === "tangled" ? "TANGLED" : t.kiteStatus === "rescuing" ? "DRONE" : t.lineSnagged ? t.snagSeverity === "deep" ? "SNAGGED" : "BRUSH" : `AoA ${Math.round(t.aoaDeg)}\xB0`;
    this.hudAltitude.textContent = `${t.airspeed.toFixed(1)} m/s \u2022 Alt ${t.altitudeM.toFixed(1)}m \u2022 ${stateTag}`;
    this.hudWindSpeed.textContent = `${t.windSpeedMph.toFixed(1)} / ${t.apparentWindMph.toFixed(1)} mph`;
    const zoneTag = `${t.windZone} ${Math.round(t.windowAngleDeg)}\xB0`;
    const locPrefix = t.levelId === "summit" ? "Summit \u2022 " : t.levelId === "beach" ? "Beach \u2022 " : "";
    this.hudWindDesc.textContent = t.inGustTunnelName ? `${t.inGustTunnelName} \u2022 ${zoneTag}` : `${locPrefix}${zoneTag}`;
    this.hudWindArrow.style.transform = `rotate(${Math.round(t.windAzimuthDeg)}deg)`;
    const spec = LINE_SPECS[t.lineWeight];
    const pct = Math.min(100, Math.round(t.tensionRatio * 100));
    const kg = t.tensionN / 9.81;
    const effMax = Math.round(t.effectiveMaxTensionN);
    const wornTag = effMax < spec.maxTensionN - 2 ? ` (${effMax} N worn)` : ` (${spec.maxTensionN} N)`;
    this.hudLineLabel.textContent = `${spec.name}${wornTag}`;
    this.hudTensionVal.textContent = `${Math.round(t.tensionN)} N \u2022 ${kg.toFixed(1)} kg (${pct}%)`;
    this.hudTensionFill.style.width = `${pct}%`;
    this.hudLrTension.textContent = `L ${Math.round(t.leftTensionN)}N / R ${Math.round(t.rightTensionN)}N`;
    if (t.pilotSpeedMph >= 0.4) {
      const sign = t.pilotMotionLabel === "Power Sprint" || t.pilotMotionLabel === "Gain Ground" ? "+" : t.pilotMotionLabel === "Give Ground" ? "-" : "";
      const shortLbl = t.pilotMotionLabel === "Power Sprint" ? "Run Back!" : t.pilotMotionLabel === "Gain Ground" ? "Gain" : t.pilotMotionLabel === "Give Ground" ? "Give" : "Step";
      this.hudPilotStance.textContent = `${shortLbl} ${sign}${t.pilotSpeedMph.toFixed(1)} mph`;
    } else {
      this.hudPilotStance.textContent = "Planted";
    }
    this.hudPilotStance.className = t.pilotMotionLabel === "Power Sprint" || t.pilotMotionLabel === "Gain Ground" ? "pilot-gain" : t.pilotMotionLabel === "Give Ground" ? "pilot-give" : "";
    this.hudPitch.textContent = `${Math.round(t.bridlePitchDeg)}\xB0 / ${Math.round(t.aoaDeg)}\xB0`;
    this.hudLength.textContent = t.lineSnagged && t.snagSeverity === "deep" ? `${t.snagFreeLengthM.toFixed(1)}m Free (Snag)` : t.slackAmount > 0.25 ? `${t.lineLengthM}m (Slack)` : `${t.lineLengthM}m Fixed`;
    const absW = Math.abs(t.wrapCount);
    if (absW === 0) {
      this.hudWraps.textContent = "0";
      this.hudWraps.className = "";
    } else {
      const dir = t.wrapCount > 0 ? "CW" : "CCW";
      this.hudWraps.textContent = `${absW} ${dir}`;
      this.hudWraps.className = absW >= spec.maxSafeWraps - 1 ? "wrap-danger" : absW >= 3 ? "wrap-warn" : "";
    }
    const lLinePct = Math.round(t.leftLineHealth * 100);
    const rLinePct = Math.round(t.rightLineHealth * 100);
    const minLinePct = Math.min(lLinePct, rLinePct);
    this.hudLineHealth.textContent = Math.abs(lLinePct - rLinePct) >= 4 ? `${lLinePct}/${rLinePct}%` : `${minLinePct}%`;
    this.hudLineHealth.className = minLinePct < 45 ? "wrap-danger" : minLinePct < 75 ? "wrap-warn" : "";
    const condPct = Math.round(t.kiteCondition * 100);
    this.hudIntegrity.textContent = `${condPct}%`;
    this.hudIntegrity.className = condPct < 45 ? "wrap-danger" : condPct < 75 ? "wrap-warn" : "";
    this.btnRescueInline.style.display = "none";
    this.btnResetInline.style.display = "none";
    if (t.kiteStatus === "crashed") {
      this.hudAlert.className = "alert-pill";
      this.hudAlertText.textContent = t.statusReason;
      this.btnRescueInline.style.display = "inline-block";
      this.btnResetInline.style.display = "inline-block";
      this.hudAlert.style.display = "inline-flex";
    } else if (t.kiteStatus === "tangled") {
      this.hudAlert.className = "alert-pill";
      this.hudAlertText.textContent = t.statusReason || "Tangled in Pine Branches!";
      this.btnRescueInline.style.display = "inline-block";
      this.btnResetInline.style.display = "inline-block";
      this.hudAlert.style.display = "inline-flex";
    } else if (t.kiteStatus === "rescuing") {
      this.hudAlert.className = "alert-pill info";
      this.hudAlertText.textContent = t.statusReason;
      this.hudAlert.style.display = "inline-flex";
    } else if (t.kiteStatus === "landed") {
      this.hudAlert.className = "alert-pill land";
      this.hudAlertText.textContent = t.statusReason;
      this.btnResetInline.style.display = t.statusReason.startsWith("Clean Launch Ready") ? "none" : "inline-block";
      this.hudAlert.style.display = "inline-flex";
    } else if (t.lineSnagged) {
      const which = t.leftLineSnagged && t.rightLineSnagged ? "Both Lines" : t.leftLineSnagged ? "Left Line" : "Right Line";
      const obs = t.snagObstacleLabel ?? "Obstacle";
      if (t.snagSeverity === "foliage") {
        this.hudAlert.className = "alert-pill warn";
        this.hudAlertText.textContent = `${which} Clipping ${obs} \u2014 Pulling loose!`;
      } else {
        this.hudAlert.className = "alert-pill";
        this.hudAlertText.textContent = `${which} Snagged on ${obs} (${t.snagFreeLengthM.toFixed(1)}m free) \u2014 Fly back to unwrap or [T] Drone`;
        this.btnRescueInline.style.display = "inline-block";
      }
      this.hudAlert.style.display = "inline-flex";
    } else if (t.tensionRatio > 0.85) {
      this.hudAlert.className = "alert-pill";
      this.hudAlertText.textContent = "HIGH TENSION! Give Ground or Steer to Window Edge!";
      this.hudAlert.style.display = "inline-flex";
    } else if (absW >= spec.maxSafeWraps - 1) {
      const unwind = t.wrapCount > 0 ? t.controlScheme === "dualsense" ? "Left (L-Stick \u2190 / L2)" : t.controlScheme === "symmetric" ? "Left (S)" : t.controlScheme === "mouse" ? "Left (Mouse \u2190)" : "Left (A)" : t.controlScheme === "dualsense" ? "Right (L-Stick \u2192 / R2)" : t.controlScheme === "symmetric" ? "Right (;)" : t.controlScheme === "mouse" ? "Right (Mouse \u2192)" : "Right (D)";
      this.hudAlert.className = "alert-pill";
      this.hudAlertText.textContent = `Heavy Twist (${absW})! Spin ${unwind} to unwrap`;
      this.hudAlert.style.display = "inline-flex";
    } else if (t.landingReady) {
      this.hudAlert.className = "alert-pill land";
      this.hudAlertText.textContent = "Clean Landing Envelope \u2014 Settle upright to touch down";
      this.hudAlert.style.display = "inline-flex";
    } else if (t.turtleState === "active") {
      this.hudAlert.className = "alert-pill info";
      this.hudAlertText.textContent = t.statusReason;
      this.hudAlert.style.display = "inline-flex";
    } else if (t.kiteStatus === "stalled") {
      this.hudAlert.className = "alert-pill warn";
      this.hudAlertText.textContent = t.statusReason;
      this.hudAlert.style.display = "inline-flex";
    } else {
      this.hudAlert.style.display = "none";
    }
  }
};
function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? "0" : ""}${rem}`;
}

// src/world/PassWorld.ts
import * as THREE3 from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
var PassWorld = class {
  renderer;
  scene;
  camera;
  sim;
  texLoader = new THREE3.TextureLoader();
  gltfLoader = new GLTFLoader();
  kiteRoot = new THREE3.Group();
  KITE_SCALE = 1.15;
  sailLeftMesh = null;
  sailRightMesh = null;
  tailLeftObj = null;
  tailRightObj = null;
  sailLeftMat = null;
  sailRightMat = null;
  handlesRig = new THREE3.Group();
  leftHandlePivot = new THREE3.Group();
  rightHandlePivot = new THREE3.Group();
  leftEyeletAnchor = new THREE3.Object3D();
  rightEyeletAnchor = new THREE3.Object3D();
  leftLineSegments = [];
  rightLineSegments = [];
  leftLineMat;
  rightLineMat;
  landingRing;
  landingRingMat;
  birdRigs = [];
  goldenBirdRigs = [];
  seagullHazardRigs = [];
  ambientBirds = [];
  hawkRig = null;
  droneRig = null;
  palmRigs = [];
  beachgoerRigs = [];
  gateVisuals = [];
  gateGuideDots = [];
  gateShockwaves = [];
  shockwaveGeo = new THREE3.TorusGeometry(1, 0.055, 8, 36);
  windStreaks = [];
  leafMesh = null;
  leaves = [];
  seedMesh = null;
  seeds = [];
  dummyObj = new THREE3.Object3D();
  tunnelSwirls = [];
  particles = [];
  particleGeo = new THREE3.SphereGeometry(0.11, 6, 6);
  currentLookTarget = new THREE3.Vector3(0, 20, 2);
  lookOffsetYaw = 0;
  lookOffsetPitch = 0;
  timeAcc = 0;
  LINE_SEGS = 44;
  skyMat;
  groundMat;
  cliffMat;
  groundGeo;
  alpineSkyTex = null;
  beachSkyTex = null;
  meadowTex = null;
  sandTex = null;
  oceanTex = null;
  oceanGeo = null;
  oceanMat = null;
  oceanBasePos = null;
  surfFoamBands = [];
  alpinePeaksGroup = new THREE3.Group();
  summitObstaclesGroup = new THREE3.Group();
  passObstaclesGroup = new THREE3.Group();
  beachGroup = new THREE3.Group();
  activeVisualLevel = "pass";
  constructor(canvas, sim) {
    this.sim = sim;
    this.renderer = new THREE3.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE3.SRGBColorSpace;
    this.renderer.toneMapping = THREE3.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE3.PCFShadowMap;
    this.scene = new THREE3.Scene();
    this.scene.background = new THREE3.Color(10212070);
    this.scene.fog = new THREE3.FogExp2(12903150, 44e-4);
    this.camera = new THREE3.PerspectiveCamera(68, 16 / 9, 0.05, 420);
    this.camera.position.set(...CAMERA_ORIGIN);
    this.scene.add(this.camera);
    this.leftLineMat = new THREE3.MeshBasicMaterial({ color: 2827293 });
    this.rightLineMat = new THREE3.MeshBasicMaterial({ color: 2827293 });
    this.scene.add(this.alpinePeaksGroup);
    this.summitObstaclesGroup.visible = false;
    this.scene.add(this.summitObstaclesGroup);
    this.scene.add(this.passObstaclesGroup);
    this.beachGroup.visible = false;
    this.scene.add(this.beachGroup);
    this.setupLights();
    this.buildSkyAndMountains();
    this.buildTerrainAndCliffs();
    this.buildBeachEnvironment();
    this.buildGustTunnels();
    this.buildWindStreaks();
    this.buildBlowingLeaves();
    this.buildWindGates();
    this.buildHandlesRig();
    this.buildKiteLines();
    this.buildLandingMarker();
    this.scene.add(this.kiteRoot);
    this.syncLevelVisuals(this.sim.levelId);
    this.handleResize();
  }
  setupLights() {
    const hemi = new THREE3.HemisphereLight(12315135, 8154962, 1.9);
    this.scene.add(hemi);
    const sun = new THREE3.DirectionalLight(16773586, 2.5);
    sun.position.set(34, 62, 28);
    sun.target.position.set(0, 12, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 165;
    sun.shadow.camera.left = -45;
    sun.shadow.camera.right = 45;
    sun.shadow.camera.top = 45;
    sun.shadow.camera.bottom = -45;
    sun.shadow.bias = -5e-4;
    this.scene.add(sun);
    this.scene.add(sun.target);
    const handleRim = new THREE3.DirectionalLight(16774628, 0.9);
    handleRim.position.set(-12, 22, 32);
    this.scene.add(handleRim);
  }
  async loadTextureAsync(url, repeatX = 1, repeatY = 1, isColor = true) {
    const tex = await this.texLoader.loadAsync(url);
    if (isColor) tex.colorSpace = THREE3.SRGBColorSpace;
    tex.wrapS = THREE3.RepeatWrapping;
    tex.wrapT = THREE3.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }
  buildSkyAndMountains() {
    const skyGeo = new THREE3.SphereGeometry(240, 32, 20);
    this.skyMat = new THREE3.MeshBasicMaterial({
      color: 16777215,
      side: THREE3.BackSide,
      fog: false
    });
    const skyDome = new THREE3.Mesh(skyGeo, this.skyMat);
    skyDome.rotation.y = Math.PI * 0.5;
    skyDome.position.set(0, 10, 0);
    this.scene.add(skyDome);
    const peakMatFar = new THREE3.MeshStandardMaterial({
      color: 9019074,
      roughness: 0.95,
      metalness: 0
    });
    const peakMatMid = new THREE3.MeshStandardMaterial({
      color: 7311016,
      roughness: 0.92,
      metalness: 0
    });
    const farPeaks = [
      [-95, 18, -145, 55, 62],
      [-38, 12, -155, 48, 56],
      [28, 15, -150, 52, 60],
      [92, 20, -140, 58, 66],
      [-65, 8, -118, 42, 46],
      [62, 10, -120, 44, 48]
    ];
    farPeaks.forEach(([x, y, z, r, h], idx) => {
      const geo = new THREE3.ConeGeometry(r, h, 7);
      const mesh = new THREE3.Mesh(geo, idx < 4 ? peakMatFar : peakMatMid);
      mesh.position.set(x, y, z);
      mesh.rotation.y = idx * 0.6;
      this.alpinePeaksGroup.add(mesh);
    });
  }
  buildBeachEnvironment() {
    const oceanGeo = new THREE3.PlaneGeometry(290, 210, 64, 48);
    oceanGeo.rotateX(-Math.PI / 2);
    const pos = oceanGeo.attributes.position;
    this.oceanBasePos = new Float32Array(pos.array.length);
    this.oceanBasePos.set(pos.array);
    const oceanMat = new THREE3.MeshStandardMaterial({
      color: 4113868,
      roughness: 0.34,
      metalness: 0.08,
      transparent: true,
      opacity: 0.9
    });
    const oceanMesh = new THREE3.Mesh(oceanGeo, oceanMat);
    oceanMesh.position.set(0, BEACH_WATER_Y, -110);
    oceanMesh.receiveShadow = true;
    this.beachGroup.add(oceanMesh);
    this.oceanGeo = oceanGeo;
    this.oceanMat = oceanMat;
    for (let band = 0; band < 2; band++) {
      const foamGeo = new THREE3.PlaneGeometry(150, 1.85 - band * 0.45, 64, 1);
      foamGeo.rotateX(-Math.PI / 2);
      const fPos = foamGeo.attributes.position;
      for (let i = 0; i < fPos.count; i++) {
        const fx = fPos.getX(i);
        const fz = fPos.getZ(i);
        const shoreZ = getBeachShoreZ(fx);
        const wz = shoreZ + fz + (band === 0 ? 0.55 : -1.55);
        const wy = Math.max(BEACH_WATER_Y + 0.035, getTerrainHeight(fx, wz, "beach") + 0.045);
        fPos.setXYZ(i, fx, wy, wz);
      }
      foamGeo.computeVertexNormals();
      const foamMat = new THREE3.MeshBasicMaterial({
        color: 16252927,
        transparent: true,
        opacity: band === 0 ? 0.68 : 0.44,
        depthWrite: false
      });
      const foamMesh = new THREE3.Mesh(foamGeo, foamMat);
      this.beachGroup.add(foamMesh);
      this.surfFoamBands.push(foamMesh);
    }
    const islandLushMat = new THREE3.MeshStandardMaterial({
      color: 5217389,
      roughness: 0.9,
      metalness: 0
    });
    const islandFarMat = new THREE3.MeshStandardMaterial({
      color: 7252130,
      roughness: 0.94,
      metalness: 0
    });
    const islandSandMat = new THREE3.MeshStandardMaterial({
      color: 15258014,
      roughness: 0.92,
      metalness: 0
    });
    const islands = [
      { x: -82, z: -115, rx: 32, h: 20, rz: 22, far: false },
      { x: -34, z: -145, rx: 24, h: 15, rz: 16, far: true },
      { x: 48, z: -136, rx: 36, h: 24, rz: 24, far: true },
      { x: 108, z: -102, rx: 34, h: 21, rz: 22, far: false },
      { x: -115, z: -68, rx: 28, h: 14, rz: 20, far: false }
    ];
    islands.forEach((isl, idx) => {
      const group = new THREE3.Group();
      group.position.set(isl.x, BEACH_WATER_Y - 0.3, isl.z);
      const baseGeo = new THREE3.CylinderGeometry(isl.rx * 0.85, isl.rx * 1.05, 1.4, 14);
      const baseMesh = new THREE3.Mesh(baseGeo, islandSandMat);
      baseMesh.scale.set(1, 1, isl.rz / isl.rx);
      baseMesh.position.y = 0.5;
      group.add(baseMesh);
      const hillGeo = new THREE3.ConeGeometry(isl.rx * 0.82, isl.h, 11);
      const hillMesh = new THREE3.Mesh(hillGeo, isl.far ? islandFarMat : islandLushMat);
      hillMesh.scale.set(1, 1, isl.rz / isl.rx);
      hillMesh.position.y = isl.h * 0.45 + 0.4;
      hillMesh.rotation.y = idx * 0.8;
      group.add(hillMesh);
      const subGeo = new THREE3.ConeGeometry(isl.rx * 0.52, isl.h * 0.72, 9);
      const subMesh = new THREE3.Mesh(subGeo, isl.far ? islandFarMat : islandLushMat);
      subMesh.position.set(isl.rx * 0.32, isl.h * 0.32 + 0.4, isl.rz * 0.14);
      group.add(subMesh);
      this.beachGroup.add(group);
    });
    const plankMat = new THREE3.MeshStandardMaterial({
      color: 12753774,
      roughness: 0.9,
      metalness: 0
    });
    const postMat = new THREE3.MeshStandardMaterial({
      color: 9201732,
      roughness: 0.92,
      metalness: 0
    });
    const boardwalkZ = 29;
    const deckY = getTerrainHeight(0, boardwalkZ, "beach") + 0.08;
    const deckGeo = new THREE3.BoxGeometry(66, 0.12, 3.2);
    const deckMesh = new THREE3.Mesh(deckGeo, plankMat);
    deckMesh.position.set(0, deckY, boardwalkZ);
    deckMesh.receiveShadow = true;
    this.beachGroup.add(deckMesh);
    const postGeo = new THREE3.CylinderGeometry(0.08, 0.09, 0.72, 7);
    for (let px = -30; px <= 30; px += 4) {
      const py = getTerrainHeight(px, boardwalkZ + 1.55, "beach");
      const post = new THREE3.Mesh(postGeo, postMat);
      post.position.set(px, py + 0.35, boardwalkZ + 1.55);
      post.castShadow = true;
      this.beachGroup.add(post);
    }
  }
  buildTerrainAndCliffs() {
    const width = 140;
    const depth = 165;
    const segX = 96;
    const segZ = 112;
    this.groundGeo = new THREE3.PlaneGeometry(width, depth, segX, segZ);
    this.groundGeo.rotateX(-Math.PI / 2);
    const pos = this.groundGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setZ(i, pos.getZ(i) - 32);
    }
    const colors = new Float32Array(pos.count * 3);
    this.groundGeo.setAttribute("color", new THREE3.BufferAttribute(colors, 3));
    this.updateTerrainGeometry();
    this.groundMat = new THREE3.MeshStandardMaterial({
      color: 10799480,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0
    });
    const groundMesh = new THREE3.Mesh(this.groundGeo, this.groundMat);
    groundMesh.receiveShadow = true;
    this.scene.add(groundMesh);
    this.cliffMat = new THREE3.MeshStandardMaterial({
      color: 14205861,
      roughness: 0.9,
      metalness: 0.02
    });
    BUTTRESS_SPECS.forEach((b) => {
      const cliffGeo = new THREE3.DodecahedronGeometry(b.radius, 1);
      const cPos = cliffGeo.attributes.position;
      for (let i = 0; i < cPos.count; i++) {
        const vx = cPos.getX(i);
        const vy = cPos.getY(i);
        const vz = cPos.getZ(i);
        const crag = getCliffCragScale(vx, vz);
        cPos.setXYZ(i, vx * crag, vy * (b.height / b.radius) * 0.72, vz * crag);
      }
      cliffGeo.computeVertexNormals();
      const mesh = new THREE3.Mesh(cliffGeo, this.cliffMat);
      mesh.position.set(b.x, getTerrainHeight(b.x, b.z, "pass") - 3, b.z);
      mesh.rotation.y = b.rotY;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.passObstaclesGroup.add(mesh);
    });
    BOULDER_SPECS.forEach((b) => {
      const bGeo = new THREE3.DodecahedronGeometry(1, 1);
      bGeo.scale(b.radiusX, b.radiusY, b.radiusZ);
      bGeo.computeVertexNormals();
      const mesh = new THREE3.Mesh(bGeo, this.cliffMat);
      mesh.position.set(b.x, getTerrainHeight(b.x, b.z, "pass") + b.radiusY * 0.35, b.z);
      mesh.rotation.y = b.rotY;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.passObstaclesGroup.add(mesh);
    });
    ROCK_PILLAR_SPECS.forEach((p) => {
      const pGeo = new THREE3.CylinderGeometry(p.topRadius, p.baseRadius, p.height, 8, 6);
      const pPos = pGeo.attributes.position;
      for (let i = 0; i < pPos.count; i++) {
        const vx = pPos.getX(i);
        const vy = pPos.getY(i);
        const vz = pPos.getZ(i);
        const frac = (vy + p.height * 0.5) / Math.max(0.1, p.height);
        const crag = 1 + 0.08 * Math.sin(frac * Math.PI * 3 + p.rotY) + 0.06 * Math.cos(vx * 1.4 - vz * 1.2);
        pPos.setXYZ(i, vx * crag, vy, vz * crag);
      }
      pGeo.computeVertexNormals();
      const mesh = new THREE3.Mesh(pGeo, this.cliffMat);
      mesh.position.set(p.x, getTerrainHeight(p.x, p.z, "pass") - 0.6 + p.height * 0.5, p.z);
      mesh.rotation.y = p.rotY;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.passObstaclesGroup.add(mesh);
    });
    const fallenLogMat = new THREE3.MeshStandardMaterial({ color: 7031602, roughness: 0.94, metalness: 0 });
    const logEndMat = new THREE3.MeshStandardMaterial({ color: 12754548, roughness: 0.9, metalness: 0 });
    const driftwoodMat = new THREE3.MeshStandardMaterial({ color: 13155494, roughness: 0.92, metalness: 0 });
    const signWoodMat = new THREE3.MeshStandardMaterial({ color: 8214583, roughness: 0.9, metalness: 0 });
    const signBoardMat = new THREE3.MeshStandardMaterial({ color: 14469020, roughness: 0.86, metalness: 0 });
    const signAccentMat = new THREE3.MeshStandardMaterial({ color: 3894876, roughness: 0.85, metalness: 0 });
    const buildLogMesh = (log, level, targetGroup) => {
      const group = new THREE3.Group();
      const cy = getTerrainHeight(log.x, log.z, level) + log.radius * 0.68;
      group.position.set(log.x, cy, log.z);
      group.rotation.y = log.rotY;
      const mat = log.isDriftwood ? driftwoodMat : fallenLogMat;
      const trunkGeo = new THREE3.CylinderGeometry(log.radius * 0.92, log.radius * 1.06, log.length, 9, 3);
      trunkGeo.rotateZ(Math.PI / 2);
      const trunk = new THREE3.Mesh(trunkGeo, [mat, logEndMat, logEndMat]);
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      group.add(trunk);
      const stubGeo = new THREE3.CylinderGeometry(log.radius * 0.24, log.radius * 0.36, log.radius * 2.2, 6);
      const stub = new THREE3.Mesh(stubGeo, mat);
      stub.position.set(log.length * 0.16, log.radius * 0.85, log.radius * 0.25);
      stub.rotation.set(0.35, 0, -0.55);
      stub.castShadow = true;
      group.add(stub);
      targetGroup.add(group);
    };
    PASS_LOG_SPECS.forEach((log) => buildLogMesh(log, "pass", this.passObstaclesGroup));
    SUMMIT_BOULDER_SPECS.forEach((b) => {
      const bGeo = new THREE3.DodecahedronGeometry(1, 1);
      bGeo.scale(b.radiusX, b.radiusY, b.radiusZ);
      bGeo.computeVertexNormals();
      const mesh = new THREE3.Mesh(bGeo, this.cliffMat);
      mesh.position.set(b.x, getTerrainHeight(b.x, b.z, "summit") + b.radiusY * 0.35, b.z);
      mesh.rotation.y = b.rotY;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.summitObstaclesGroup.add(mesh);
    });
    SIGNPOST_SPECS.forEach((sp) => {
      const group = new THREE3.Group();
      const baseY = getTerrainHeight(sp.x, sp.z, "summit") - 0.05;
      group.position.set(sp.x, baseY, sp.z);
      group.rotation.y = sp.rotY;
      const cairnGeo = new THREE3.DodecahedronGeometry(0.56, 0);
      cairnGeo.scale(1, 0.62, 1);
      const cairn = new THREE3.Mesh(cairnGeo, this.cliffMat);
      cairn.position.y = 0.24;
      cairn.castShadow = true;
      cairn.receiveShadow = true;
      group.add(cairn);
      const postGeo = new THREE3.CylinderGeometry(0.11, 0.14, sp.height, 7);
      const post = new THREE3.Mesh(postGeo, signWoodMat);
      post.position.y = sp.height * 0.5;
      post.castShadow = true;
      post.receiveShadow = true;
      group.add(post);
      const board1Geo = new THREE3.BoxGeometry(1.55, 0.26, 0.08);
      const board1 = new THREE3.Mesh(board1Geo, signBoardMat);
      board1.position.set(0.18, sp.height - 0.42, 0.08);
      board1.castShadow = true;
      group.add(board1);
      const stripe1 = new THREE3.Mesh(new THREE3.BoxGeometry(1.15, 0.07, 0.09), signAccentMat);
      stripe1.position.set(0.16, sp.height - 0.42, 0.08);
      group.add(stripe1);
      const board2Geo = new THREE3.BoxGeometry(1.38, 0.24, 0.08);
      const board2 = new THREE3.Mesh(board2Geo, signBoardMat);
      board2.position.set(-0.16, sp.height - 0.74, -0.07);
      board2.rotation.y = 0.28;
      board2.castShadow = true;
      group.add(board2);
      this.summitObstaclesGroup.add(group);
    });
    BEACH_ROCK_SPECS.forEach((b) => {
      const bGeo = new THREE3.DodecahedronGeometry(1, 1);
      bGeo.scale(b.radiusX, b.radiusY, b.radiusZ);
      bGeo.computeVertexNormals();
      const mesh = new THREE3.Mesh(bGeo, this.cliffMat);
      mesh.position.set(b.x, getTerrainHeight(b.x, b.z, "beach") + b.radiusY * 0.35, b.z);
      mesh.rotation.y = b.rotY;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.beachGroup.add(mesh);
    });
    BEACH_DRIFTWOOD_SPECS.forEach((dw) => buildLogMesh(dw, "beach", this.beachGroup));
    const towerWoodMat = new THREE3.MeshStandardMaterial({ color: 11963744, roughness: 0.9, metalness: 0 });
    const towerWallMat = new THREE3.MeshStandardMaterial({ color: 16249575, roughness: 0.82, metalness: 0 });
    const towerAccentMat = new THREE3.MeshStandardMaterial({ color: 14241339, roughness: 0.78, metalness: 0 });
    const towerRoofMat = new THREE3.MeshStandardMaterial({ color: 3505546, roughness: 0.84, metalness: 0 });
    LIFEGUARD_TOWER_SPECS.forEach((t) => {
      const group = new THREE3.Group();
      const baseY = getTerrainHeight(t.x, t.z, "beach") - 0.1;
      group.position.set(t.x, baseY, t.z);
      group.rotation.y = t.rotY;
      group.scale.setScalar(t.scale);
      const stiltGeo = new THREE3.BoxGeometry(0.22, 2.85, 0.22);
      const stiltOffsets = [
        [-1.25, -1.25],
        [1.25, -1.25],
        [-1.25, 1.25],
        [1.25, 1.25]
      ];
      for (const [sx, sz] of stiltOffsets) {
        const stilt = new THREE3.Mesh(stiltGeo, towerWoodMat);
        stilt.position.set(sx, 1.4, sz);
        stilt.castShadow = true;
        stilt.receiveShadow = true;
        group.add(stilt);
      }
      const braceGeo = new THREE3.BoxGeometry(2.6, 0.12, 0.12);
      for (const bz of [-1.25, 1.25]) {
        const brace = new THREE3.Mesh(braceGeo, towerWoodMat);
        brace.position.set(0, 1.2, bz);
        brace.castShadow = true;
        group.add(brace);
      }
      const ladderRailGeo = new THREE3.BoxGeometry(0.1, 3, 0.1);
      for (const lx of [-0.35, 0.35]) {
        const rail = new THREE3.Mesh(ladderRailGeo, towerWoodMat);
        rail.position.set(lx, 1.45, 1.48);
        rail.rotation.x = -0.18;
        rail.castShadow = true;
        group.add(rail);
      }
      for (let r = 0; r < 6; r++) {
        const rung = new THREE3.Mesh(new THREE3.BoxGeometry(0.75, 0.07, 0.07), towerWoodMat);
        rung.position.set(0, 0.45 + r * 0.44, 1.62 - r * 0.08);
        group.add(rung);
      }
      const deck = new THREE3.Mesh(new THREE3.BoxGeometry(3.2, 0.22, 3.2), towerWoodMat);
      deck.position.y = 2.82;
      deck.castShadow = true;
      deck.receiveShadow = true;
      group.add(deck);
      const cabinBase = new THREE3.Mesh(new THREE3.BoxGeometry(2.55, 1.15, 2.55), towerWallMat);
      cabinBase.position.y = 3.5;
      cabinBase.castShadow = true;
      cabinBase.receiveShadow = true;
      group.add(cabinBase);
      const stripe = new THREE3.Mesh(new THREE3.BoxGeometry(2.62, 0.28, 2.62), towerAccentMat);
      stripe.position.y = 3.55;
      group.add(stripe);
      const winPostGeo = new THREE3.BoxGeometry(0.16, 1.1, 0.16);
      for (const [wx, wz] of [
        [-1.18, -1.18],
        [1.18, -1.18],
        [-1.18, 1.18],
        [1.18, 1.18]
      ]) {
        const wp = new THREE3.Mesh(winPostGeo, towerWallMat);
        wp.position.set(wx, 4.55, wz);
        wp.castShadow = true;
        group.add(wp);
      }
      const roof = new THREE3.Mesh(new THREE3.ConeGeometry(2.45, 1.05, 4), towerRoofMat);
      roof.position.y = 5.52;
      roof.rotation.y = Math.PI * 0.25;
      roof.castShadow = true;
      roof.receiveShadow = true;
      group.add(roof);
      this.beachGroup.add(group);
    });
  }
  updateTerrainGeometry() {
    const pos = this.groundGeo.attributes.position;
    const colorAttr = this.groundGeo.attributes.color;
    const cMeadow = new THREE3.Color(16777215);
    const cSlope = new THREE3.Color(13284764);
    const cValley = new THREE3.Color(14281680);
    const cSummitEdge = new THREE3.Color(13953220);
    const cDrySand = new THREE3.Color(16774622);
    const cWetSand = new THREE3.Color(14267260);
    const cSeabed = new THREE3.Color(5421245);
    const tmpColor = new THREE3.Color();
    const isSummit = this.sim.levelId === "summit";
    const isBeach = this.sim.levelId === "beach";
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const wz = pos.getZ(i);
      const wy = getTerrainHeight(wx, wz);
      pos.setY(i, wy);
      if (isBeach) {
        if (wy <= BEACH_WATER_Y) {
          const depthT = THREE3.MathUtils.clamp((BEACH_WATER_Y - wy) / 2.2, 0, 1);
          tmpColor.copy(cWetSand).lerp(cSeabed, depthT);
        } else {
          const wetT = THREE3.MathUtils.clamp((wy - BEACH_WATER_Y) / 0.55, 0, 1);
          tmpColor.copy(cWetSand).lerp(cDrySand, wetT);
        }
      } else if (isSummit) {
        const dist = Math.hypot(wx, wz - 8);
        const rimMix = THREE3.MathUtils.clamp((dist - 36) / 30, 0, 1);
        tmpColor.copy(cMeadow).lerp(cSummitEdge, rimMix * 0.6);
      } else {
        const slopeMix = THREE3.MathUtils.clamp((Math.abs(wx) - 16.5) / 14, 0, 1);
        const valleyMix = THREE3.MathUtils.clamp((10 - wy) / 12, 0, 1);
        tmpColor.copy(cMeadow).lerp(cValley, valleyMix * 0.45).lerp(cSlope, slopeMix * 0.85);
      }
      colorAttr.setXYZ(i, tmpColor.r, tmpColor.g, tmpColor.b);
    }
    pos.needsUpdate = true;
    colorAttr.needsUpdate = true;
    this.groundGeo.computeVertexNormals();
  }
  syncLevelVisuals(level) {
    this.activeVisualLevel = level;
    const isSummit = level === "summit";
    const isPass = level === "pass";
    const isBeach = level === "beach";
    this.summitObstaclesGroup.visible = isSummit;
    this.passObstaclesGroup.visible = isPass;
    this.alpinePeaksGroup.visible = !isBeach;
    this.beachGroup.visible = isBeach;
    for (const rig of this.birdRigs) {
      rig.root.visible = isPass;
    }
    for (const rig of this.seagullHazardRigs) {
      rig.root.visible = isBeach;
    }
    if (this.hawkRig) {
      this.hawkRig.root.visible = !isBeach;
    }
    for (const ab of this.ambientBirds) {
      ab.root.visible = ab.kind === "seagull" ? isBeach : !isBeach;
    }
    this.scene.background = new THREE3.Color(isBeach ? 9033454 : 10212070);
    this.scene.fog = new THREE3.FogExp2(
      isBeach ? 14283256 : isPass ? 12903150 : 13428982,
      isBeach ? 24e-4 : isPass ? 44e-4 : 28e-4
    );
    if (this.skyMat) {
      const targetSky = isBeach ? this.beachSkyTex : this.alpineSkyTex;
      if (targetSky) {
        this.skyMat.map = targetSky;
        this.skyMat.needsUpdate = true;
      }
    }
    if (this.groundMat) {
      const targetGround = isBeach ? this.sandTex : this.meadowTex;
      if (targetGround) {
        this.groundMat.map = targetGround;
        this.groundMat.color.setHex(16777215);
        this.groundMat.needsUpdate = true;
      } else {
        this.groundMat.color.setHex(isBeach ? 15718307 : 10799480);
      }
    }
    if (this.leafMesh) {
      const palette = isBeach ? [
        new THREE3.Color(4954436),
        // palm frond green
        new THREE3.Color(7649357),
        // sunlit tropical leaf
        new THREE3.Color(15902017),
        // warm hibiscus gold
        new THREE3.Color(15231838),
        // coral petal
        new THREE3.Color(16245682)
        // sunlit sand/shell flake
      ] : [
        new THREE3.Color(8104034),
        // alpine sage green
        new THREE3.Color(10404970),
        // sunlit meadow leaf
        new THREE3.Color(15122778),
        // golden aspen
        new THREE3.Color(14257221),
        // warm autumn amber
        new THREE3.Color(13199430),
        // soft russet
        new THREE3.Color(16248534)
        // alpine blossom petal
      ];
      for (let i = 0; i < this.leaves.length; i++) {
        this.leafMesh.setColorAt(i, palette[i % palette.length]);
      }
      if (this.leafMesh.instanceColor) this.leafMesh.instanceColor.needsUpdate = true;
    }
    if (this.groundGeo) {
      this.updateTerrainGeometry();
    }
  }
  buildGustTunnels() {
    GUST_TUNNELS.forEach((tunnel) => {
      const group = new THREE3.Group();
      group.position.set(...tunnel.center);
      for (let r = 0; r < 3; r++) {
        const pts = [];
        const phase = r / 3 * Math.PI * 2;
        const steps = 22;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const z = (0.5 - t) * tunnel.length;
          const ang = phase + t * Math.PI * 3;
          const rad = tunnel.radius * (0.68 + 0.16 * Math.sin(t * Math.PI * 2));
          pts.push(new THREE3.Vector3(Math.cos(ang) * rad, Math.sin(ang) * rad * 0.72, z));
        }
        const curve = new THREE3.CatmullRomCurve3(pts);
        const tubeGeo = new THREE3.TubeGeometry(curve, 32, 0.11, 5, false);
        const tubeMat = new THREE3.MeshBasicMaterial({
          color: tunnel.colorHex,
          transparent: true,
          opacity: 0.36,
          depthWrite: false
        });
        const mesh = new THREE3.Mesh(tubeGeo, tubeMat);
        group.add(mesh);
      }
      this.passObstaclesGroup.add(group);
      this.tunnelSwirls.push(group);
    });
  }
  buildWindStreaks() {
    const streakGeo = new THREE3.BoxGeometry(0.06, 0.06, 3.6);
    const streakMat = new THREE3.MeshBasicMaterial({
      color: 16251903,
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    });
    for (let i = 0; i < 24; i++) {
      const mesh = new THREE3.Mesh(streakGeo, streakMat);
      const basePos = new THREE3.Vector3(
        (Math.random() - 0.5) * 38,
        16 + Math.random() * 20,
        18 - Math.random() * 52
      );
      mesh.position.copy(basePos);
      this.scene.add(mesh);
      this.windStreaks.push({
        mesh,
        basePos,
        speedMul: 0.8 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2
      });
    }
  }
  buildBlowingLeaves() {
    const leafGeo = new THREE3.BufferGeometry();
    const positions = new Float32Array([
      // Left half of leaf blade (tip -> mid-left -> stem, with gentle camber)
      0,
      0,
      0.16,
      -0.075,
      0.022,
      0.02,
      0,
      0,
      -0.14,
      // Right half of leaf blade (tip -> stem -> mid-right)
      0,
      0,
      0.16,
      0,
      0,
      -0.14,
      0.075,
      0.022,
      0.02,
      // Slight curled wing tips for organic silhouette
      -0.075,
      0.022,
      0.02,
      -0.048,
      0.032,
      -0.08,
      0,
      0,
      -0.14,
      0.075,
      0.022,
      0.02,
      0,
      0,
      -0.14,
      0.048,
      0.032,
      -0.08
    ]);
    leafGeo.setAttribute("position", new THREE3.BufferAttribute(positions, 3));
    leafGeo.computeVertexNormals();
    const leafMat = new THREE3.MeshStandardMaterial({
      color: 16777215,
      roughness: 0.72,
      metalness: 0,
      side: THREE3.DoubleSide
    });
    const leafCount = 90;
    const leafMesh = new THREE3.InstancedMesh(leafGeo, leafMat, leafCount);
    leafMesh.frustumCulled = false;
    const palette = [
      new THREE3.Color(8104034),
      // alpine sage green
      new THREE3.Color(10404970),
      // sunlit meadow leaf
      new THREE3.Color(15122778),
      // golden aspen
      new THREE3.Color(14257221),
      // warm autumn amber
      new THREE3.Color(13199430),
      // soft russet
      new THREE3.Color(16248534)
      // alpine blossom petal
    ];
    const px = this.sim.pilotPos.x;
    const py = this.sim.pilotPos.y;
    const pz = this.sim.pilotPos.z;
    for (let i = 0; i < leafCount; i++) {
      const lx = px + (Math.random() - 0.5) * 64;
      const lz = pz + 12 - Math.random() * 58;
      const ly = Math.max(getTerrainHeight(lx, lz) + 0.6, py + 0.4 + Math.random() * 22);
      const data = {
        pos: new THREE3.Vector3(lx, ly, lz),
        rot: new THREE3.Euler(Math.random() * Math.PI * 2, Math.random() * Math.PI * 2, Math.random() * Math.PI * 2),
        rotSpeed: new THREE3.Vector3(
          (Math.random() - 0.5) * 5.2,
          (Math.random() - 0.5) * 4.4,
          (Math.random() - 0.5) * 5.8
        ),
        speedMul: 0.62 + Math.random() * 0.72,
        flutterPhase: Math.random() * Math.PI * 2,
        flutterAmp: 0.45 + Math.random() * 0.9,
        scale: 0.75 + Math.random() * 0.85
      };
      this.leaves.push(data);
      leafMesh.setColorAt(i, palette[i % palette.length]);
    }
    if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true;
    this.scene.add(leafMesh);
    this.leafMesh = leafMesh;
    const seedGeo = new THREE3.OctahedronGeometry(0.055, 0);
    const seedMat = new THREE3.MeshBasicMaterial({
      color: 16775654,
      transparent: true,
      opacity: 0.78,
      depthWrite: false
    });
    const seedCount = 36;
    const seedMesh = new THREE3.InstancedMesh(seedGeo, seedMat, seedCount);
    seedMesh.frustumCulled = false;
    for (let i = 0; i < seedCount; i++) {
      const sx = px + (Math.random() - 0.5) * 54;
      const sz = pz + 10 - Math.random() * 48;
      const sy = Math.max(getTerrainHeight(sx, sz) + 0.8, py + 0.6 + Math.random() * 18);
      this.seeds.push({
        pos: new THREE3.Vector3(sx, sy, sz),
        rot: new THREE3.Euler(0, 0, 0),
        rotSpeed: new THREE3.Vector3(1.2, 1.8, 0.9),
        speedMul: 0.38 + Math.random() * 0.45,
        flutterPhase: Math.random() * Math.PI * 2,
        flutterAmp: 0.65 + Math.random() * 0.8,
        scale: 0.7 + Math.random() * 0.8
      });
    }
    this.scene.add(seedMesh);
    this.seedMesh = seedMesh;
  }
  buildWindGates() {
    const maxSlots = 8;
    const outerGeo = new THREE3.TorusGeometry(1, 0.048, 12, 42);
    const innerGeo = new THREE3.TorusGeometry(0.84, 0.022, 8, 32);
    const auraGeo = new THREE3.RingGeometry(0.76, 1, 36);
    for (let i = 0; i < maxSlots; i++) {
      const group = new THREE3.Group();
      const outerMat = new THREE3.MeshBasicMaterial({
        color: 4577510,
        transparent: true,
        opacity: 0.85
      });
      group.add(new THREE3.Mesh(outerGeo, outerMat));
      const innerMat = new THREE3.MeshBasicMaterial({
        color: 16775398,
        transparent: true,
        opacity: 0.72
      });
      group.add(new THREE3.Mesh(innerGeo, innerMat));
      const auraMat = new THREE3.MeshBasicMaterial({
        color: 16774868,
        transparent: true,
        opacity: 0.18,
        side: THREE3.DoubleSide,
        depthWrite: false
      });
      group.add(new THREE3.Mesh(auraGeo, auraMat));
      group.visible = false;
      this.scene.add(group);
      this.gateVisuals.push({ group, outerMat, innerMat, auraMat });
    }
    const dotGeo = new THREE3.SphereGeometry(0.14, 8, 8);
    const dotMat = new THREE3.MeshBasicMaterial({
      color: 16774864,
      transparent: true,
      opacity: 0.58,
      depthWrite: false
    });
    for (let i = 0; i < 24; i++) {
      const dot = new THREE3.Mesh(dotGeo, dotMat);
      dot.visible = false;
      this.scene.add(dot);
      this.gateGuideDots.push(dot);
    }
  }
  buildHandlesRig() {
    this.handlesRig.position.set(0, -0.34, -0.62);
    this.leftHandlePivot.position.set(-0.32, 0, 0);
    this.rightHandlePivot.position.set(0.32, 0, 0);
    this.leftEyeletAnchor.position.set(0.0362, 0.1423, -0.1453);
    this.rightEyeletAnchor.position.set(-0.0362, 0.1423, -0.1453);
    this.leftHandlePivot.add(this.leftEyeletAnchor);
    this.rightHandlePivot.add(this.rightEyeletAnchor);
    this.handlesRig.add(this.leftHandlePivot);
    this.handlesRig.add(this.rightHandlePivot);
    this.camera.add(this.handlesRig);
  }
  buildKiteLines() {
    const segGeo = new THREE3.CylinderGeometry(1, 1, 1, 5, 1);
    for (let i = 0; i < this.LINE_SEGS; i++) {
      const mL = new THREE3.Mesh(segGeo, this.leftLineMat);
      const mR = new THREE3.Mesh(segGeo, this.rightLineMat);
      mL.frustumCulled = false;
      mR.frustumCulled = false;
      this.scene.add(mL);
      this.scene.add(mR);
      this.leftLineSegments.push(mL);
      this.rightLineSegments.push(mR);
    }
  }
  buildLandingMarker() {
    const ringGeo = new THREE3.RingGeometry(0.75, 1.05, 28);
    ringGeo.rotateX(-Math.PI / 2);
    this.landingRingMat = new THREE3.MeshBasicMaterial({
      color: 16774095,
      transparent: true,
      opacity: 0,
      side: THREE3.DoubleSide,
      depthWrite: false
    });
    this.landingRing = new THREE3.Mesh(ringGeo, this.landingRingMat);
    this.scene.add(this.landingRing);
  }
  async loadModels() {
    const [
      skyTex,
      beachSkyTex,
      meadowTex,
      sandTex,
      oceanTex,
      cliffTex,
      cliffNorm,
      cliffRough,
      kiteSailTex,
      hawkTex,
      pineTex,
      kiteGltf,
      handleLeftGltf,
      handleRightGltf,
      treeGltf,
      birdGltf,
      hawkGltf,
      droneGltf,
      palmGltf,
      umbrellaGltf,
      beachgoerGltf,
      seagullGltf
    ] = await Promise.all([
      this.loadTextureAsync("assets/textures/sky_watercolor.png", 1, 1, true),
      this.loadTextureAsync("assets/textures/beach_sky_watercolor.png", 1, 1, true),
      this.loadTextureAsync("assets/textures/meadow_watercolor.png", 16, 18, true),
      this.loadTextureAsync("assets/textures/sand_watercolor.png", 16, 18, true),
      this.loadTextureAsync("assets/textures/ocean_watercolor.png", 14, 10, true),
      this.loadTextureAsync("assets/textures/cliff_watercolor.png", 4, 4, true),
      this.loadTextureAsync("assets/textures/cliff_normal.png", 4, 4, false),
      this.loadTextureAsync("assets/textures/cliff_roughness.png", 4, 4, false),
      this.loadTextureAsync("assets/textures/kite_sail.png", 1, 1, true),
      this.loadTextureAsync("assets/textures/red_tailed_hawk.png", 1, 1, true),
      this.loadTextureAsync("assets/textures/pine_watercolor.png", 2, 2, true),
      this.gltfLoader.loadAsync("assets/models/kite.glb"),
      this.gltfLoader.loadAsync("assets/models/handle_left.glb"),
      this.gltfLoader.loadAsync("assets/models/handle_right.glb"),
      this.gltfLoader.loadAsync("assets/models/pine_tree.glb"),
      this.gltfLoader.loadAsync("assets/models/bird.glb"),
      this.gltfLoader.loadAsync("assets/models/red_tailed_hawk.glb"),
      this.gltfLoader.loadAsync("assets/models/rescue_drone.glb"),
      this.gltfLoader.loadAsync("assets/models/palm_tree.glb"),
      this.gltfLoader.loadAsync("assets/models/beach_umbrella.glb"),
      this.gltfLoader.loadAsync("assets/models/beachgoer.glb"),
      this.gltfLoader.loadAsync("assets/models/seagull.glb")
    ]);
    skyTex.wrapT = THREE3.ClampToEdgeWrapping;
    beachSkyTex.wrapT = THREE3.ClampToEdgeWrapping;
    this.alpineSkyTex = skyTex;
    this.beachSkyTex = beachSkyTex;
    this.meadowTex = meadowTex;
    this.sandTex = sandTex;
    this.oceanTex = oceanTex;
    this.skyMat.map = this.sim.levelId === "beach" ? beachSkyTex : skyTex;
    this.skyMat.needsUpdate = true;
    this.groundMat.color.setHex(16777215);
    this.groundMat.map = this.sim.levelId === "beach" ? sandTex : meadowTex;
    this.groundMat.needsUpdate = true;
    if (this.oceanMat) {
      this.oceanMat.color.setHex(16777215);
      this.oceanMat.map = oceanTex;
      this.oceanMat.needsUpdate = true;
    }
    this.cliffMat.color.setHex(16777215);
    this.cliffMat.map = cliffTex;
    this.cliffMat.normalMap = cliffNorm;
    this.cliffMat.roughnessMap = cliffRough;
    this.cliffMat.needsUpdate = true;
    kiteSailTex.flipY = false;
    kiteSailTex.wrapS = THREE3.ClampToEdgeWrapping;
    kiteSailTex.wrapT = THREE3.ClampToEdgeWrapping;
    kiteSailTex.anisotropy = 8;
    kiteSailTex.needsUpdate = true;
    const kiteModel = kiteGltf.scene;
    kiteModel.traverse((obj) => {
      if (obj.isMesh) {
        const mesh = obj;
        mesh.castShadow = true;
        if (mesh.name === "SailLeft") {
          this.sailLeftMesh = mesh;
          this.sailLeftMat = new THREE3.MeshStandardMaterial({
            map: kiteSailTex,
            emissive: new THREE3.Color(16777215),
            emissiveMap: kiteSailTex,
            emissiveIntensity: 0.48,
            alphaTest: 0.45,
            roughness: 0.42,
            metalness: 0,
            side: THREE3.DoubleSide
          });
          mesh.material = this.sailLeftMat;
        } else if (mesh.name === "SailRight") {
          this.sailRightMesh = mesh;
          this.sailRightMat = new THREE3.MeshStandardMaterial({
            map: kiteSailTex,
            emissive: new THREE3.Color(16777215),
            emissiveMap: kiteSailTex,
            emissiveIntensity: 0.48,
            alphaTest: 0.45,
            roughness: 0.42,
            metalness: 0,
            side: THREE3.DoubleSide
          });
          mesh.material = this.sailRightMat;
        }
      }
      if (obj.name === "TailLeft") this.tailLeftObj = obj;
      if (obj.name === "TailRight") this.tailRightObj = obj;
    });
    kiteModel.rotation.x = Math.PI / 2;
    this.kiteRoot.scale.setScalar(this.KITE_SCALE);
    this.kiteRoot.add(kiteModel);
    const hLeft = handleLeftGltf.scene;
    const hRight = handleRightGltf.scene;
    hLeft.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = false;
        obj.receiveShadow = false;
      }
    });
    hRight.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = false;
        obj.receiveShadow = false;
      }
    });
    this.leftHandlePivot.add(hLeft);
    this.rightHandlePivot.add(hRight);
    const pineFoliageMat = new THREE3.MeshStandardMaterial({
      map: pineTex,
      roughness: 0.88,
      metalness: 0
    });
    const pineTrunkMat = new THREE3.MeshStandardMaterial({
      color: 6044712,
      roughness: 0.92
    });
    treeGltf.scene.traverse((obj) => {
      if (obj.isMesh) {
        const mesh = obj;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.material = mesh.name.startsWith("Foliage") ? pineFoliageMat : pineTrunkMat;
      }
    });
    TREE_HAZARDS.forEach((tree) => {
      const tMesh = treeGltf.scene.clone(true);
      tMesh.position.set(...tree.position);
      tMesh.scale.setScalar(tree.scale);
      tMesh.rotation.y = tree.id * 1.37 % (Math.PI * 2);
      this.passObstaclesGroup.add(tMesh);
    });
    SUMMIT_TREE_HAZARDS.forEach((tree) => {
      const tMesh = treeGltf.scene.clone(true);
      tMesh.position.set(...tree.position);
      tMesh.scale.setScalar(tree.scale);
      tMesh.rotation.y = (tree.id * 1.91 + 0.5) % (Math.PI * 2);
      this.summitObstaclesGroup.add(tMesh);
    });
    this.sim.birds.forEach(() => {
      const bScene = birdGltf.scene.clone(true);
      bScene.scale.setScalar(1.35);
      bScene.visible = this.sim.levelId === "pass";
      let leftWing = null;
      let rightWing = null;
      bScene.traverse((obj) => {
        if (obj.isMesh) obj.castShadow = true;
        if (obj.name === "LeftWing") leftWing = obj;
        if (obj.name === "RightWing") rightWing = obj;
      });
      this.scene.add(bScene);
      this.birdRigs.push({ root: bScene, leftWing, rightWing });
    });
    const goldenBirdMat = new THREE3.MeshStandardMaterial({
      color: 16766784,
      emissive: 16752640,
      emissiveIntensity: 0.68,
      metalness: 0.58,
      roughness: 0.24
    });
    const goldenAuraGeo = new THREE3.RingGeometry(0.68, 0.96, 24);
    this.sim.goldenBirds.forEach(() => {
      const gScene = birdGltf.scene.clone(true);
      gScene.visible = false;
      let lw = null;
      let rw = null;
      gScene.traverse((obj) => {
        if (obj.isMesh) {
          const mesh = obj;
          mesh.castShadow = false;
          mesh.material = goldenBirdMat;
        }
        if (obj.name === "LeftWing") lw = obj;
        if (obj.name === "RightWing") rw = obj;
      });
      const auraMat = new THREE3.MeshBasicMaterial({
        color: 16771174,
        transparent: true,
        opacity: 0.55,
        side: THREE3.DoubleSide,
        depthWrite: false
      });
      const aura = new THREE3.Mesh(goldenAuraGeo, auraMat);
      gScene.add(aura);
      this.scene.add(gScene);
      this.goldenBirdRigs.push({ root: gScene, leftWing: lw, rightWing: rw, aura });
    });
    hawkTex.flipY = false;
    hawkTex.wrapS = THREE3.ClampToEdgeWrapping;
    hawkTex.wrapT = THREE3.ClampToEdgeWrapping;
    hawkTex.anisotropy = 8;
    hawkTex.needsUpdate = true;
    const hawkMat = new THREE3.MeshStandardMaterial({
      map: hawkTex,
      roughness: 0.68,
      metalness: 0,
      side: THREE3.DoubleSide
    });
    const hawkScene = hawkGltf.scene;
    hawkScene.scale.setScalar(1.22);
    let hawkLeftWing = null;
    let hawkRightWing = null;
    let hawkTailGroup = null;
    let hawkHeadGroup = null;
    hawkScene.traverse((obj) => {
      if (obj.isMesh) {
        const mesh = obj;
        mesh.castShadow = true;
        mesh.material = hawkMat;
      }
      if (obj.name === "LeftWing") hawkLeftWing = obj;
      if (obj.name === "RightWing") hawkRightWing = obj;
      if (obj.name === "TailGroup") hawkTailGroup = obj;
      if (obj.name === "HeadGroup") hawkHeadGroup = obj;
    });
    const initHawkPos = new THREE3.Vector3(
      this.sim.pilotPos.x + 6.5,
      this.sim.pilotPos.y + 8.5,
      this.sim.pilotPos.z - 14.5
    );
    hawkScene.position.copy(initHawkPos);
    this.scene.add(hawkScene);
    this.hawkRig = {
      root: hawkScene,
      leftWing: hawkLeftWing,
      rightWing: hawkRightWing,
      tailGroup: hawkTailGroup,
      headGroup: hawkHeadGroup,
      orbitAngle: 0.45,
      flapTimer: 2.8,
      flapBurstRemaining: 0,
      flapPhase: 0,
      bankAngle: 0,
      position: initHawkPos.clone(),
      velocity: new THREE3.Vector3(-4.5, 0.2, -1.5)
    };
    const swallowTints = [4017251, 4938868, 6048318, 3557208, 6378054];
    for (let flock = 0; flock < 2; flock++) {
      for (let m = 0; m < 5; m++) {
        const bScene = birdGltf.scene.clone(true);
        const sScale = 0.62 + m % 3 * 0.1;
        bScene.scale.setScalar(sScale);
        const tint = new THREE3.Color(swallowTints[(flock * 5 + m) % swallowTints.length]);
        let lw = null;
        let rw = null;
        bScene.traverse((obj) => {
          if (obj.isMesh) {
            const mesh = obj;
            mesh.castShadow = false;
            mesh.material = new THREE3.MeshStandardMaterial({
              color: tint,
              roughness: 0.78,
              metalness: 0
            });
          }
          if (obj.name === "LeftWing") lw = obj;
          if (obj.name === "RightWing") rw = obj;
        });
        const initPos = new THREE3.Vector3(
          this.sim.pilotPos.x + (flock === 0 ? -14 : 16) + m * 1.4,
          this.sim.pilotPos.y + 9.5 + flock * 5,
          this.sim.pilotPos.z - 24 - m * 1.1
        );
        bScene.position.copy(initPos);
        this.scene.add(bScene);
        this.ambientBirds.push({
          kind: "swallow",
          root: bScene,
          leftWing: lw,
          rightWing: rw,
          flockId: flock,
          memberIdx: m,
          phase: flock * 3.1 - m * 0.16,
          speed: flock === 0 ? 0.52 : -0.46,
          rx: flock === 0 ? 25 : 29,
          rz: flock === 0 ? 15 : 18,
          ry: 3.2,
          altOffset: flock === 0 ? 10.5 : 15.5,
          zOffset: flock === 0 ? -24 : -32,
          xOffset: flock === 0 ? -4 : 6,
          flapPhase: m * 1.1,
          flapSpeed: 12.2 + m % 3 * 1.1,
          glideTimer: 1.5 + m * 0.4,
          gliding: false,
          bankAngle: 0,
          position: initPos.clone(),
          prevPos: initPos.clone()
        });
      }
    }
    const eagleConfigs = [
      { phase: 0.3, speed: 0.19, rx: 38, rz: 24, ry: 3.5, alt: 22, zOff: -42, xOff: -12, scale: 1.45 },
      { phase: 2.1, speed: -0.16, rx: 46, rz: 28, ry: 4, alt: 27, zOff: -54, xOff: 14, scale: 1.62 },
      { phase: 4.2, speed: 0.14, rx: 52, rz: 32, ry: 4.5, alt: 31, zOff: -64, xOff: -6, scale: 1.75 },
      { phase: 5.3, speed: -0.21, rx: 34, rz: 20, ry: 2.8, alt: 19, zOff: -36, xOff: 18, scale: 1.38 }
    ];
    eagleConfigs.forEach((cfg, idx) => {
      const eScene = hawkGltf.scene.clone(true);
      eScene.scale.setScalar(cfg.scale);
      let lw = null;
      let rw = null;
      eScene.traverse((obj) => {
        if (obj.isMesh) {
          const mesh = obj;
          mesh.castShadow = false;
          mesh.material = hawkMat;
        }
        if (obj.name === "LeftWing") lw = obj;
        if (obj.name === "RightWing") rw = obj;
      });
      const initPos = new THREE3.Vector3(
        this.sim.pilotPos.x + cfg.xOff,
        this.sim.pilotPos.y + cfg.alt,
        this.sim.pilotPos.z + cfg.zOff
      );
      eScene.position.copy(initPos);
      this.scene.add(eScene);
      this.ambientBirds.push({
        kind: "eagle",
        root: eScene,
        leftWing: lw,
        rightWing: rw,
        flockId: 10 + idx,
        memberIdx: idx,
        phase: cfg.phase,
        speed: cfg.speed,
        rx: cfg.rx,
        rz: cfg.rz,
        ry: cfg.ry,
        altOffset: cfg.alt,
        zOffset: cfg.zOff,
        xOffset: cfg.xOff,
        flapPhase: idx * 1.4,
        flapSpeed: 7.5,
        glideTimer: 3.5 + idx * 1.2,
        gliding: true,
        bankAngle: 0,
        position: initPos.clone(),
        prevPos: initPos.clone()
      });
    });
    const dScene = droneGltf.scene;
    dScene.scale.setScalar(1.65);
    const rotors = [];
    dScene.traverse((obj) => {
      if (obj.isMesh) obj.castShadow = true;
      if (obj.name === "RotorFL" || obj.name === "RotorFR" || obj.name === "RotorBL" || obj.name === "RotorBR") {
        rotors.push(obj);
      }
    });
    dScene.visible = false;
    this.scene.add(dScene);
    this.droneRig = { root: dScene, rotors };
    palmGltf.scene.traverse((obj) => {
      if (obj.isMesh) {
        const mesh = obj;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (mesh.material && mesh.material.isMeshStandardMaterial) {
          mesh.material.side = THREE3.DoubleSide;
        }
      }
    });
    PALM_SPECS.forEach((palm) => {
      const pScene = palmGltf.scene.clone(true);
      pScene.position.set(palm.x, palm.y, palm.z);
      pScene.scale.setScalar(palm.scale);
      pScene.rotation.y = palm.rotY;
      let crown = null;
      const fronds = [];
      pScene.traverse((obj) => {
        if (obj.name === "PalmCrown") crown = obj;
        if (obj.name.startsWith("Frond_")) fronds.push(obj);
      });
      this.beachGroup.add(pScene);
      this.palmRigs.push({
        root: pScene,
        crown,
        fronds,
        baseRotY: palm.rotY,
        phase: palm.id * 1.13
      });
    });
    UMBRELLA_SPECS.forEach((u) => {
      const uScene = umbrellaGltf.scene.clone(true);
      uScene.position.set(u.x, u.y, u.z);
      uScene.scale.setScalar(u.scale);
      uScene.rotation.y = u.rotY;
      uScene.traverse((obj) => {
        if (obj.isMesh) {
          const mesh = obj;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          if (mesh.name === "UmbrellaCanopy" && mesh.material) {
            const mat = mesh.material.clone();
            mat.color.setHex(u.stripeColorHex);
            mat.side = THREE3.DoubleSide;
            mesh.material = mat;
          } else if (mesh.name === "BeachTowel" && mesh.material) {
            const mat = mesh.material.clone();
            mat.color.setHex(u.towelColorHex);
            mesh.material = mat;
          }
        }
      });
      this.beachGroup.add(uScene);
    });
    BEACHGOER_SPECS.forEach((spec, idx) => {
      const bgScene = beachgoerGltf.scene.clone(true);
      const st = BEACHGOER_STATES[idx];
      bgScene.position.set(st.x, st.y, st.z);
      bgScene.scale.setScalar(spec.scale);
      bgScene.rotation.y = st.facingYaw;
      let leftLeg = null;
      let rightLeg = null;
      let leftArm = null;
      let rightArm = null;
      bgScene.traverse((obj) => {
        if (obj.isMesh) {
          const mesh = obj;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          if (mesh.name === "TorsoShirt" && mesh.material) {
            const mat = mesh.material.clone();
            mat.color.setHex(spec.shirtColorHex);
            mesh.material = mat;
          } else if (mesh.name === "Shorts" && mesh.material) {
            const mat = mesh.material.clone();
            mat.color.setHex(spec.shortsColorHex);
            mesh.material = mat;
          }
        }
        if (obj.name === "LeftLeg") leftLeg = obj;
        if (obj.name === "RightLeg") rightLeg = obj;
        if (obj.name === "LeftArm") leftArm = obj;
        if (obj.name === "RightArm") rightArm = obj;
      });
      this.beachGroup.add(bgScene);
      this.beachgoerRigs.push({
        root: bgScene,
        leftLeg,
        rightLeg,
        leftArm,
        rightArm
      });
    });
    this.sim.birds.forEach(() => {
      const gScene = seagullGltf.scene.clone(true);
      gScene.scale.setScalar(1.32);
      gScene.visible = this.sim.levelId === "beach";
      let lw = null;
      let rw = null;
      gScene.traverse((obj) => {
        if (obj.isMesh) obj.castShadow = true;
        if (obj.name === "LeftWing") lw = obj;
        if (obj.name === "RightWing") rw = obj;
      });
      this.scene.add(gScene);
      this.seagullHazardRigs.push({ root: gScene, leftWing: lw, rightWing: rw });
    });
    const gullConfigs = [
      { phase: 0.4, speed: 0.34, rx: 32, rz: 18, ry: 2.6, alt: 11.5, zOff: -28, xOff: -8, scale: 1.15 },
      { phase: 1.9, speed: -0.29, rx: 38, rz: 22, ry: 3.1, alt: 14.5, zOff: -36, xOff: 10, scale: 1.25 },
      { phase: 3.5, speed: 0.26, rx: 44, rz: 26, ry: 3.4, alt: 18, zOff: -46, xOff: -4, scale: 1.32 },
      { phase: 4.8, speed: -0.36, rx: 28, rz: 16, ry: 2.2, alt: 9.5, zOff: -22, xOff: 14, scale: 1.08 },
      { phase: 5.7, speed: 0.31, rx: 36, rz: 20, ry: 2.8, alt: 13, zOff: -34, xOff: -16, scale: 1.18 },
      { phase: 2.6, speed: -0.24, rx: 48, rz: 28, ry: 3.6, alt: 21, zOff: -55, xOff: 6, scale: 1.38 }
    ];
    gullConfigs.forEach((cfg, idx) => {
      const gScene = seagullGltf.scene.clone(true);
      gScene.scale.setScalar(cfg.scale);
      gScene.visible = this.sim.levelId === "beach";
      let lw = null;
      let rw = null;
      gScene.traverse((obj) => {
        if (obj.isMesh) obj.castShadow = false;
        if (obj.name === "LeftWing") lw = obj;
        if (obj.name === "RightWing") rw = obj;
      });
      const initPos = new THREE3.Vector3(
        this.sim.pilotPos.x + cfg.xOff,
        this.sim.pilotPos.y + cfg.alt,
        this.sim.pilotPos.z + cfg.zOff
      );
      gScene.position.copy(initPos);
      this.scene.add(gScene);
      this.ambientBirds.push({
        kind: "seagull",
        root: gScene,
        leftWing: lw,
        rightWing: rw,
        flockId: 20 + idx,
        memberIdx: idx,
        phase: cfg.phase,
        speed: cfg.speed,
        rx: cfg.rx,
        rz: cfg.rz,
        ry: cfg.ry,
        altOffset: cfg.alt,
        zOffset: cfg.zOff,
        xOffset: cfg.xOff,
        flapPhase: idx * 1.2,
        flapSpeed: 8.6,
        glideTimer: 2.4 + idx * 0.7,
        gliding: idx % 2 === 0,
        bankAngle: 0,
        position: initPos.clone(),
        prevPos: initPos.clone()
      });
    });
    this.syncLevelVisuals(this.sim.levelId);
  }
  spawnBurst(pos, colorHex, count = 20) {
    const mat = new THREE3.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE3.Mesh(this.particleGeo, mat);
      mesh.position.copy(pos);
      const vel = new THREE3.Vector3(
        (Math.random() - 0.5) * 9,
        (Math.random() - 0.2) * 8,
        (Math.random() - 0.5) * 9
      );
      this.scene.add(mesh);
      this.particles.push({ mesh, vel, life: 0, maxLife: 0.7 + Math.random() * 0.4 });
    }
  }
  spawnGateClearEffect(pos, hue, patternComplete) {
    const color = new THREE3.Color().setHSL(hue / 360, 0.9, 0.68);
    const burstHex = patternComplete ? 16771189 : color.getHex();
    this.spawnBurst(pos, burstHex, patternComplete ? 36 : 22);
    this.spawnBurst(pos, 16777215, patternComplete ? 16 : 10);
    const mat = new THREE3.MeshBasicMaterial({
      color: patternComplete ? 16773280 : color,
      transparent: true,
      opacity: 0.95,
      depthWrite: false
    });
    const mesh = new THREE3.Mesh(this.shockwaveGeo, mat);
    mesh.position.copy(pos);
    mesh.lookAt(this.sim.hands.x, this.sim.hands.y, this.sim.hands.z);
    const baseRadius = THREE3.MathUtils.clamp(this.sim.lineLengthM * 0.16, 2.9, 5.2);
    mesh.scale.setScalar(baseRadius);
    this.scene.add(mesh);
    this.gateShockwaves.push({
      mesh,
      mat,
      life: 0,
      maxLife: patternComplete ? 0.65 : 0.48,
      baseRadius
    });
  }
  addLookDelta(dx, dy) {
    this.lookOffsetYaw = THREE3.MathUtils.clamp(this.lookOffsetYaw - dx * 22e-4, -0.5, 0.5);
    this.lookOffsetPitch = THREE3.MathUtils.clamp(this.lookOffsetPitch - dy * 18e-4, -0.35, 0.4);
  }
  update(dt) {
    this.timeAcc += dt;
    if (this.activeVisualLevel !== this.sim.levelId) {
      this.syncLevelVisuals(this.sim.levelId);
    }
    this.kiteRoot.position.copy(this.sim.kitePos);
    this.kiteRoot.quaternion.copy(this.sim.kiteQuat);
    if (this.sailLeftMat) {
      this.sailLeftMat.color.setRGB(1 - this.sim.leftTear * 0.45, 1 - this.sim.leftTear * 0.55, 1 - this.sim.leftTear * 0.55);
    }
    if (this.sailRightMat) {
      this.sailRightMat.color.setRGB(1 - this.sim.rightTear * 0.45, 1 - this.sim.rightTear * 0.55, 1 - this.sim.rightTear * 0.55);
    }
    if (this.sailLeftMesh && this.sailRightMesh) {
      this.sailLeftMesh.rotation.set(0, 0, 0);
      this.sailRightMesh.rotation.set(0, 0, 0);
    }
    if (this.tailLeftObj && this.tailRightObj) {
      const wave = Math.sin(this.timeAcc * (6 + this.sim.airspeed * 0.5)) * 0.16;
      this.tailLeftObj.rotation.x = wave;
      this.tailRightObj.rotation.x = -wave;
    }
    const pilotSpeed = Math.hypot(this.sim.pilotVel.x, this.sim.pilotVel.z);
    const walkBobY = pilotSpeed > 0.35 ? Math.sin(this.timeAcc * (pilotSpeed > 5 ? 13 : 8.5)) * 0.055 : 0;
    const walkBobX = pilotSpeed > 0.35 ? Math.cos(this.timeAcc * (pilotSpeed > 5 ? 6.5 : 4.25)) * 0.03 : 0;
    const camBaseX = this.sim.pilotPos.x + walkBobX;
    const camBaseY = this.sim.pilotPos.y + 1.66 + walkBobY;
    const camBaseZ = this.sim.pilotPos.z + 0.15;
    const distScale = THREE3.MathUtils.clamp(this.sim.actualDistM / 22, 0.35, 1.45);
    const isMousePlaying = this.sim.settings.controlScheme === "mouse" && this.sim.screen === "playing";
    const desiredTarget = new THREE3.Vector3();
    if (isMousePlaying) {
      const winFocusX = this.sim.pilotPos.x;
      const winFocusY = this.sim.pilotPos.y + 10;
      const winFocusZ = this.sim.pilotPos.z - 18;
      const closeBoost = this.sim.actualDistM < 10 ? 0.22 : 0;
      const weightXZ = 0.56 + closeBoost;
      const weightY = 0.58 + closeBoost;
      desiredTarget.set(
        THREE3.MathUtils.lerp(winFocusX, this.sim.kitePos.x, weightXZ),
        THREE3.MathUtils.lerp(winFocusY, this.sim.kitePos.y, weightY),
        THREE3.MathUtils.lerp(winFocusZ, this.sim.kitePos.z, weightXZ)
      );
    } else {
      const kiteWeight = this.sim.actualDistM < 10 ? 0.92 : 0.84;
      const forwardFocus = new THREE3.Vector3(
        this.sim.pilotPos.x,
        this.sim.pilotPos.y + 5.5,
        this.sim.pilotPos.z - 18
      );
      desiredTarget.copy(forwardFocus).lerp(this.sim.kitePos, kiteWeight);
    }
    desiredTarget.x += Math.sin(this.lookOffsetYaw) * 10 * distScale;
    desiredTarget.y += this.lookOffsetPitch * 9 * distScale;
    this.currentLookTarget.lerp(desiredTarget, Math.min(1, dt * 5.8));
    this.lookOffsetYaw *= Math.max(0, 1 - dt * 0.7);
    this.lookOffsetPitch *= Math.max(0, 1 - dt * 0.7);
    const camShake = this.sim.screen === "playing" && this.sim.tensionRatio > 0.72 ? (this.sim.tensionRatio - 0.72) * 0.09 : 0;
    this.camera.position.set(
      camBaseX + (Math.random() - 0.5) * camShake,
      camBaseY + (Math.random() - 0.5) * camShake,
      camBaseZ
    );
    this.camera.lookAt(this.currentLookTarget);
    this.camera.updateMatrixWorld(true);
    const steer = this.sim.input.steer * this.sim.settings.steerSensitivity;
    const flarePull = this.sim.input.pullFlare ? 0.065 : 0;
    const gainPull = Math.max(0, this.sim.pilotVel.z) * 8e-3;
    const slackPush = this.sim.slackAmount * 0.075;
    const pitchNorm = (this.sim.bridlePitchDeg - 24) / 20;
    const vib = this.sim.tensionRatio > 0.65 ? Math.sin(this.timeAcc * 58) * (this.sim.tensionRatio - 0.65) * 0.015 : 0;
    const symPullL = this.sim.input.leftHandlePull * 0.08;
    const symPullR = this.sim.input.rightHandlePull * 0.08;
    const hasSymPull = symPullL > 5e-3 || symPullR > 5e-3;
    const pushPullL = hasSymPull ? symPullL - symPullR * 0.25 : -steer * 0.065;
    const pushPullR = hasSymPull ? symPullR - symPullL * 0.25 : steer * 0.065;
    const pullL = pushPullL + flarePull + gainPull - slackPush;
    const pullR = pushPullR + flarePull + gainPull - slackPush;
    this.leftHandlePivot.position.set(-0.32, vib - walkBobY * 0.35, pullL);
    this.leftHandlePivot.rotation.set(-0.22 - pitchNorm * 0.16 + pullL * 2.1, 0.12, -0.18 - pullL * 1.3);
    this.rightHandlePivot.position.set(0.32, -vib - walkBobY * 0.35, pullR);
    this.rightHandlePivot.rotation.set(-0.22 - pitchNorm * 0.16 + pullR * 2.1, -0.12, 0.18 + pullR * 1.3);
    this.handlesRig.updateMatrixWorld(true);
    this.updateKiteLines();
    this.updateLandingMarker();
    const activeHazardRigs = this.sim.levelId === "beach" ? this.seagullHazardRigs : this.birdRigs;
    this.sim.birds.forEach((b, idx) => {
      const rig = activeHazardRigs[idx];
      if (!rig) return;
      rig.root.position.copy(b.position);
      const lookTarget = b.position.clone().add(b.velocity);
      rig.root.lookAt(lookTarget);
      const flap = Math.sin(b.flapPhase) * 0.56;
      if (rig.leftWing) rig.leftWing.rotation.z = flap;
      if (rig.rightWing) rig.rightWing.rotation.z = -flap;
    });
    this.sim.goldenBirds.forEach((gb, idx) => {
      const rig = this.goldenBirdRigs[idx];
      if (!rig) return;
      rig.root.visible = gb.active;
      if (!gb.active) return;
      const edgeFade = Math.min(1, Math.min(gb.progress / 0.12, (1 - gb.progress) / 0.12));
      const visualScale = Math.max(0.05, gb.sizeScale * 1.45 * edgeFade);
      rig.root.position.copy(gb.position);
      rig.root.scale.setScalar(visualScale);
      if (gb.velocity.lengthSq() > 0.01) {
        rig.root.lookAt(gb.position.clone().add(gb.velocity));
      }
      const flap = Math.sin(gb.flapPhase) * 0.62;
      if (rig.leftWing) rig.leftWing.rotation.z = flap;
      if (rig.rightWing) rig.rightWing.rotation.z = -flap;
      rig.aura.lookAt(this.camera.position);
      const auraPulse = 1 + Math.sin(this.timeAcc * 6.5 + idx * 1.7) * 0.14;
      rig.aura.scale.setScalar(auraPulse);
      const auraMat = rig.aura.material;
      auraMat.opacity = (0.38 + Math.sin(this.timeAcc * 5 + idx) * 0.14) * edgeFade;
    });
    this.updateCompanionHawk(dt);
    this.updateAmbientBirds(dt);
    if (this.sim.levelId === "beach") {
      this.updateBeachVisuals(dt);
    }
    if (this.droneRig) {
      this.droneRig.root.visible = this.sim.droneActive;
      if (this.sim.droneActive) {
        this.droneRig.root.position.copy(this.sim.dronePos);
        this.droneRig.root.rotation.y += dt * 1.8;
        this.droneRig.root.rotation.z = Math.sin(this.timeAcc * 8) * 0.08;
        for (const r of this.droneRig.rotors) {
          r.rotation.y += dt * 32;
        }
        if (this.sim.droneProgress > 0.45 && this.sim.droneProgress < 0.78 && Math.random() < dt * 12) {
          this.spawnBurst(this.sim.dronePos, 8254950, 2);
        }
      }
    }
    this.updateWindGates(dt);
    this.tunnelSwirls.forEach((swirl, idx) => {
      swirl.rotation.z = this.timeAcc * (0.9 + idx * 0.25);
    });
    const windDir = this.sim.windVector.clone().normalize();
    const windSpd = this.sim.windSpeed;
    const px = this.sim.pilotPos.x;
    const py = this.sim.pilotPos.y;
    const pz = this.sim.pilotPos.z;
    for (const s of this.windStreaks) {
      s.mesh.position.addScaledVector(this.sim.windVector, dt * s.speedMul * 1.4);
      s.mesh.position.y += Math.sin(this.timeAcc * 2.2 + s.phase) * dt * 0.6;
      s.mesh.lookAt(s.mesh.position.clone().add(windDir));
      s.mesh.scale.z = 0.7 + windSpd * 0.08;
      if (s.mesh.position.z < pz - 58 || Math.abs(s.mesh.position.x - px) > 36) {
        s.mesh.position.z = pz + 4 - Math.random() * 12;
        s.mesh.position.x = px + (Math.random() - 0.5) * 40;
        s.mesh.position.y = Math.max(getTerrainHeight(s.mesh.position.x, s.mesh.position.z) + 2.5, py + 2 + Math.random() * 20);
      }
    }
    this.updateBlowingLeaves(dt);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      p.vel.y -= 4.5 * dt;
      const scale = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(Math.max(0.05, scale));
    }
  }
  updateWindGates(dt) {
    const gates = this.sim.gates;
    const nextOrder = this.sim.nextExpectedGateOrder;
    for (let i = 0; i < this.gateVisuals.length; i++) {
      const vis = this.gateVisuals[i];
      const gate = gates[i];
      if (!gate || gate.passed) {
        vis.group.visible = false;
        continue;
      }
      vis.group.visible = true;
      vis.group.position.set(gate.position[0], gate.position[1], gate.position[2]);
      vis.group.lookAt(this.sim.hands.x, this.sim.hands.y, this.sim.hands.z);
      vis.group.rotateZ(this.timeAcc * 0.75 + i * 0.8);
      const isNext = gate.orderIndex === nextOrder;
      const pulse = isNext ? 1.05 + Math.sin(this.timeAcc * 4.4) * 0.06 : 0.96 + Math.sin(this.timeAcc * 2.4 + i) * 0.035;
      vis.group.scale.setScalar(gate.radius * pulse);
      if (isNext) {
        vis.outerMat.color.setHSL(42 / 360, 0.95, 0.56);
        vis.outerMat.opacity = 0.94;
        vis.innerMat.color.setHex(16777215);
        vis.innerMat.opacity = 0.9;
        vis.auraMat.color.setHex(16770688);
        vis.auraMat.opacity = 0.24 + Math.sin(this.timeAcc * 5) * 0.08;
      } else {
        vis.outerMat.color.setHSL(gate.hue / 360, 0.82, 0.54);
        vis.outerMat.opacity = 0.68;
        vis.innerMat.color.setHex(16775398);
        vis.innerMat.opacity = 0.52;
        vis.auraMat.color.setHSL(gate.hue / 360, 0.75, 0.72);
        vis.auraMat.opacity = 0.12;
      }
    }
    let dotIdx = 0;
    const uncleared = gates.filter((g) => !g.passed);
    const pA = new THREE3.Vector3();
    const pB = new THREE3.Vector3();
    const pMid = new THREE3.Vector3();
    const radius = this.sim.lineLengthM;
    for (let k = 0; k < uncleared.length - 1 && dotIdx < this.gateGuideDots.length; k++) {
      const a = uncleared[k];
      const b = uncleared[k + 1];
      pA.set(a.position[0], a.position[1], a.position[2]);
      pB.set(b.position[0], b.position[1], b.position[2]);
      const steps = 3;
      for (let s = 1; s <= steps && dotIdx < this.gateGuideDots.length; s++) {
        const frac = s / (steps + 1);
        pMid.lerpVectors(pA, pB, frac).sub(this.sim.hands);
        const len = pMid.length();
        if (len > 0.1) pMid.multiplyScalar(radius / len);
        pMid.add(this.sim.hands);
        const dot = this.gateGuideDots[dotIdx++];
        dot.visible = true;
        dot.position.copy(pMid);
        const dotPulse = 0.85 + Math.sin(this.timeAcc * 4.2 - k * 1.1 - s * 0.6) * 0.3;
        dot.scale.setScalar(dotPulse);
      }
    }
    for (; dotIdx < this.gateGuideDots.length; dotIdx++) {
      this.gateGuideDots[dotIdx].visible = false;
    }
    for (let i = this.gateShockwaves.length - 1; i >= 0; i--) {
      const sw = this.gateShockwaves[i];
      sw.life += dt;
      if (sw.life >= sw.maxLife) {
        this.scene.remove(sw.mesh);
        sw.mat.dispose();
        this.gateShockwaves.splice(i, 1);
        continue;
      }
      const t = sw.life / sw.maxLife;
      const easeOut = 1 - (1 - t) * (1 - t);
      sw.mesh.scale.setScalar(sw.baseRadius * (1 + easeOut * 0.85));
      sw.mat.opacity = Math.max(0, (1 - t) * 0.92);
    }
  }
  updateBeachVisuals(dt) {
    const t = this.timeAcc;
    const windFactor = THREE3.MathUtils.clamp(this.sim.windSpeed / 6, 0.65, 1.65);
    if (this.oceanGeo && this.oceanBasePos) {
      const pos = this.oceanGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const bx = this.oceanBasePos[i * 3];
        const bz = this.oceanBasePos[i * 3 + 2];
        const wave = Math.sin(bz * 0.14 + t * 1.65) * 0.14 + Math.cos(bx * 0.09 + bz * 0.08 - t * 1.15) * 0.09;
        pos.setY(i, wave);
      }
      pos.needsUpdate = true;
    }
    if (this.oceanTex) {
      this.oceanTex.offset.y = t * 0.038 % 1;
      this.oceanTex.offset.x = Math.sin(t * 0.15) * 0.04;
    }
    this.surfFoamBands.forEach((band, idx) => {
      const surge = Math.sin(t * 1.45 + idx * 2.1);
      band.position.z = surge * (idx === 0 ? 0.95 : 0.72);
      band.position.y = Math.max(0, surge) * 0.04;
      const mat = band.material;
      mat.opacity = (idx === 0 ? 0.52 : 0.34) + Math.max(0, surge) * 0.24;
    });
    for (const palm of this.palmRigs) {
      const gust = Math.sin(t * (1.6 + 0.35 * windFactor) + palm.phase) * 0.055 * windFactor;
      const swayZ = Math.cos(t * 1.15 + palm.phase * 0.7) * 0.032 * windFactor;
      if (palm.crown) {
        palm.crown.rotation.x = gust;
        palm.crown.rotation.z = swayZ;
      }
      for (let f = 0; f < palm.fronds.length; f++) {
        const frond = palm.fronds[f];
        frond.rotation.y = Math.sin(t * (2.3 + 0.4 * windFactor) + palm.phase + f * 0.85) * 0.065 * windFactor;
      }
    }
    for (let i = 0; i < this.beachgoerRigs.length; i++) {
      const rig = this.beachgoerRigs[i];
      const st = BEACHGOER_STATES[i];
      if (!rig || !st) continue;
      const strideBob = Math.abs(Math.sin(st.walkPhase)) * 0.045;
      rig.root.position.set(st.x, st.y + strideBob, st.z);
      rig.root.rotation.y = st.facingYaw;
      const swing = Math.sin(st.walkPhase) * 0.46;
      if (rig.leftLeg) rig.leftLeg.rotation.x = swing;
      if (rig.rightLeg) rig.rightLeg.rotation.x = -swing;
      if (rig.leftArm) rig.leftArm.rotation.x = -swing * 0.75;
      if (rig.rightArm) rig.rightArm.rotation.x = swing * 0.75;
    }
    void dt;
  }
  updateAmbientBirds(dt) {
    const pilot = this.sim.pilotPos;
    const windFactor = THREE3.MathUtils.clamp(this.sim.windSpeed / 6, 0.7, 1.5);
    const vel = new THREE3.Vector3();
    const lookTarget = new THREE3.Vector3();
    const isBeach = this.sim.levelId === "beach";
    for (const b of this.ambientBirds) {
      const shouldShow = b.kind === "seagull" ? isBeach : !isBeach;
      b.root.visible = shouldShow;
      if (!shouldShow) continue;
      b.prevPos.copy(b.position);
      b.phase += dt * b.speed * (0.85 + 0.15 * windFactor);
      const a = b.phase;
      if (b.kind === "swallow") {
        const spreadX = (b.memberIdx - 2) * 1.45;
        const spreadY = Math.sin(b.memberIdx * 1.7 + this.timeAcc * 1.4) * 0.7;
        const spreadZ = Math.abs(b.memberIdx - 2) * 1.1;
        const tx = pilot.x + b.xOffset + Math.sin(a) * b.rx + Math.cos(a * 0.5) * 4.5 + spreadX;
        const tz = pilot.z + b.zOffset + Math.cos(a * 0.85) * b.rz + spreadZ;
        const rawY = pilot.y + b.altOffset + Math.sin(a * 1.6 + b.memberIdx * 0.4) * b.ry + spreadY;
        const minY = getTerrainHeight(tx, tz) + 3.8;
        b.position.set(tx, Math.max(minY, rawY), tz);
      } else if (b.kind === "seagull") {
        const tx = pilot.x + b.xOffset + Math.cos(a) * b.rx;
        const tz = pilot.z + b.zOffset + Math.sin(a) * b.rz;
        const rawY = BEACH_WATER_Y + b.altOffset + Math.sin(a * 1.2 + b.memberIdx) * b.ry;
        const minY = Math.max(BEACH_WATER_Y, getTerrainHeight(tx, tz)) + 5;
        b.position.set(tx, Math.max(minY, rawY), tz);
      } else {
        const tx = pilot.x + b.xOffset + Math.cos(a) * b.rx;
        const tz = pilot.z + b.zOffset + Math.sin(a) * b.rz;
        const rawY = pilot.y + b.altOffset + Math.sin(a * 0.9 + b.memberIdx) * b.ry;
        const minY = getTerrainHeight(tx, tz) + 12;
        b.position.set(tx, Math.max(minY, rawY), tz);
      }
      vel.subVectors(b.position, b.prevPos);
      if (vel.lengthSq() > 1e-6) {
        lookTarget.copy(b.position).add(vel);
        b.root.position.copy(b.position);
        b.root.up.set(0, 1, 0);
        b.root.lookAt(lookTarget);
        const desiredBank = THREE3.MathUtils.clamp(-Math.cos(a) * (b.kind === "swallow" ? 0.52 : 0.34), -0.6, 0.6);
        b.bankAngle = THREE3.MathUtils.lerp(b.bankAngle, desiredBank, Math.min(1, dt * 4));
        b.root.rotateZ(b.bankAngle);
      }
      b.glideTimer -= dt;
      if (b.glideTimer <= 0) {
        b.gliding = !b.gliding;
        b.glideTimer = b.kind === "swallow" ? b.gliding ? 0.55 + Math.random() * 0.65 : 1.4 + Math.random() * 1.2 : b.gliding ? 3.8 + Math.random() * 3 : 1.1 + Math.random() * 0.9;
      }
      let wingAngle;
      if (b.gliding) {
        wingAngle = b.kind === "eagle" ? 0.14 + Math.sin(this.timeAcc * 1.5 + b.memberIdx) * 0.03 : 0.08;
      } else {
        b.flapPhase += dt * b.flapSpeed;
        wingAngle = Math.sin(b.flapPhase) * (b.kind === "swallow" ? 0.64 : 0.48);
      }
      if (b.kind === "eagle") {
        if (b.leftWing) b.leftWing.rotation.z = -wingAngle;
        if (b.rightWing) b.rightWing.rotation.z = wingAngle;
      } else {
        if (b.leftWing) b.leftWing.rotation.z = wingAngle;
        if (b.rightWing) b.rightWing.rotation.z = -wingAngle;
      }
    }
  }
  updateBlowingLeaves(dt) {
    const px = this.sim.pilotPos.x;
    const py = this.sim.pilotPos.y;
    const pz = this.sim.pilotPos.z;
    const wx = this.sim.windVector.x;
    const wy = this.sim.windVector.y;
    const wz = this.sim.windVector.z;
    const windSpd = this.sim.windSpeed;
    const spinBoost = 0.7 + windSpd * 0.12;
    if (this.leafMesh) {
      for (let i = 0; i < this.leaves.length; i++) {
        const lf = this.leaves[i];
        lf.flutterPhase += dt * (2.6 + windSpd * 0.25);
        lf.pos.x += (wx * lf.speedMul + Math.sin(lf.flutterPhase) * lf.flutterAmp * 1.6) * dt;
        lf.pos.y += (wy * lf.speedMul * 0.5 + Math.cos(lf.flutterPhase * 1.3) * lf.flutterAmp * 1.1 - 0.35) * dt;
        lf.pos.z += (wz * lf.speedMul + Math.cos(lf.flutterPhase * 0.7) * 0.45) * dt;
        lf.rot.x += lf.rotSpeed.x * spinBoost * dt;
        lf.rot.y += lf.rotSpeed.y * spinBoost * dt;
        lf.rot.z += lf.rotSpeed.z * spinBoost * dt;
        const floorY = getTerrainHeight(lf.pos.x, lf.pos.z) + 0.35;
        const outOfBounds = lf.pos.z < pz - 48 || lf.pos.z > pz + 16 || Math.abs(lf.pos.x - px) > 36 || lf.pos.y < floorY || lf.pos.y > py + 28;
        if (outOfBounds) {
          lf.pos.x = px + (Math.random() - 0.5) * 58;
          lf.pos.z = pz + 11 - Math.random() * 16;
          lf.pos.y = Math.max(getTerrainHeight(lf.pos.x, lf.pos.z) + 0.8, py + 0.6 + Math.random() * 20);
        }
        this.dummyObj.position.copy(lf.pos);
        this.dummyObj.rotation.copy(lf.rot);
        this.dummyObj.scale.setScalar(lf.scale);
        this.dummyObj.updateMatrix();
        this.leafMesh.setMatrixAt(i, this.dummyObj.matrix);
      }
      this.leafMesh.instanceMatrix.needsUpdate = true;
    }
    if (this.seedMesh) {
      for (let i = 0; i < this.seeds.length; i++) {
        const sd = this.seeds[i];
        sd.flutterPhase += dt * (1.8 + windSpd * 0.14);
        sd.pos.x += (wx * sd.speedMul + Math.sin(sd.flutterPhase) * sd.flutterAmp) * dt;
        sd.pos.y += (0.28 + Math.sin(sd.flutterPhase * 1.5) * 0.55) * dt;
        sd.pos.z += wz * sd.speedMul * dt;
        const outOfBounds = sd.pos.z < pz - 44 || sd.pos.z > pz + 14 || Math.abs(sd.pos.x - px) > 30 || sd.pos.y > py + 24;
        if (outOfBounds) {
          sd.pos.x = px + (Math.random() - 0.5) * 50;
          sd.pos.z = pz + 9 - Math.random() * 14;
          sd.pos.y = Math.max(getTerrainHeight(sd.pos.x, sd.pos.z) + 0.5, py + 0.4 + Math.random() * 12);
        }
        this.dummyObj.position.copy(sd.pos);
        this.dummyObj.rotation.set(0, sd.flutterPhase, 0);
        this.dummyObj.scale.setScalar(sd.scale);
        this.dummyObj.updateMatrix();
        this.seedMesh.setMatrixAt(i, this.dummyObj.matrix);
      }
      this.seedMesh.instanceMatrix.needsUpdate = true;
    }
  }
  updateCompanionHawk(dt) {
    const hawk = this.hawkRig;
    if (!hawk) return;
    if (this.sim.levelId === "beach") {
      hawk.root.visible = false;
      return;
    }
    hawk.root.visible = true;
    const windFactor = THREE3.MathUtils.clamp(this.sim.windSpeed / 6, 0.65, 1.55);
    const angularSpeed = 0.34 + 0.08 * windFactor;
    hawk.orbitAngle += dt * angularSpeed;
    const pilot = this.sim.pilotPos;
    const kite = this.sim.kitePos;
    const centerX = pilot.x + THREE3.MathUtils.clamp((kite.x - pilot.x) * 0.35, -5, 5);
    const baseY = Math.max(pilot.y + 8.5, Math.min(pilot.y + 15.5, kite.y + 2.6));
    const centerZ = pilot.z - 16.5;
    const rx = 10.5;
    const rz = 5.8;
    const a = hawk.orbitAngle;
    const targetPos = new THREE3.Vector3(
      centerX + Math.cos(a) * rx + Math.sin(a * 0.5) * 1.6,
      baseY + Math.sin(a * 1 + 0.4) * 2.2 + Math.sin(this.timeAcc * 0.6) * 0.6,
      centerZ + Math.sin(a) * rz
    );
    const toHawk = new THREE3.Vector3().subVectors(targetPos, kite);
    const kiteDist = toHawk.length();
    const minKiteClearance = 5.4;
    if (kiteDist < minKiteClearance) {
      if (kiteDist < 0.01) toHawk.set(1, 0.5, 0).normalize();
      else toHawk.divideScalar(kiteDist);
      targetPos.addScaledVector(toHawk, minKiteClearance - kiteDist);
    }
    const camToKite = new THREE3.Vector3().subVectors(kite, this.camera.position);
    const camToKiteLen = camToKite.length();
    if (camToKiteLen > 1) {
      const rayDir = camToKite.clone().divideScalar(camToKiteLen);
      const camToHawk = new THREE3.Vector3().subVectors(targetPos, this.camera.position);
      const proj = camToHawk.dot(rayDir);
      if (proj > 2 && proj < camToKiteLen + 1.5) {
        const closest = this.camera.position.clone().addScaledVector(rayDir, proj);
        const perp = new THREE3.Vector3().subVectors(targetPos, closest);
        const perpDist = perp.length();
        const sightlineMargin = 3.2;
        if (perpDist < sightlineMargin) {
          if (perpDist < 0.01) perp.set(0, 1, 0);
          else perp.divideScalar(perpDist);
          targetPos.addScaledVector(perp, sightlineMargin - perpDist);
        }
      }
    }
    const hawkCliff = sampleCliffCollision(targetPos, 2.2);
    if (hawkCliff.hit) {
      targetPos.addScaledVector(hawkCliff.normal, hawkCliff.penetration + 1.2);
    }
    const hawkTree = sampleTreeCollision(targetPos, 1.8);
    if (hawkTree.hit) {
      targetPos.addScaledVector(hawkTree.normal, hawkTree.penetration + 0.9);
    }
    const groundY = getTerrainHeight(targetPos.x, targetPos.z);
    if (targetPos.y < groundY + 5) {
      targetPos.y = groundY + 5;
    }
    const desiredVel = new THREE3.Vector3().subVectors(targetPos, hawk.position).multiplyScalar(1.85);
    const maxSpeed = 9.5;
    if (desiredVel.length() > maxSpeed) desiredVel.setLength(maxSpeed);
    const prevVel = hawk.velocity.clone();
    hawk.velocity.lerp(desiredVel, Math.min(1, dt * 3.2));
    if (hawk.velocity.lengthSq() < 0.25) {
      hawk.velocity.set(-Math.sin(a) * 5, 0.1, Math.cos(a) * 3);
    }
    hawk.position.addScaledVector(hawk.velocity, dt);
    const accel = new THREE3.Vector3().subVectors(hawk.velocity, prevVel).divideScalar(Math.max(1e-3, dt));
    const fwd = hawk.velocity.clone().normalize();
    const rightAxis = new THREE3.Vector3().crossVectors(new THREE3.Vector3(0, 1, 0), fwd);
    if (rightAxis.lengthSq() > 1e-4) rightAxis.normalize();
    const lateralAccel = accel.dot(rightAxis);
    const desiredBank = THREE3.MathUtils.clamp(-lateralAccel * 0.085 - Math.cos(a) * 0.24, -0.68, 0.68);
    hawk.bankAngle = THREE3.MathUtils.lerp(hawk.bankAngle, desiredBank, Math.min(1, dt * 3.5));
    hawk.root.position.copy(hawk.position);
    hawk.root.up.set(0, 1, 0);
    hawk.root.lookAt(hawk.position.clone().add(fwd));
    hawk.root.rotateZ(hawk.bankAngle);
    hawk.flapTimer -= dt;
    const isClimbing = hawk.velocity.y > 0.75;
    if (hawk.flapTimer <= 0 && hawk.flapBurstRemaining <= 0) {
      hawk.flapBurstRemaining = isClimbing ? 3 : 2;
      hawk.flapPhase = 0;
      hawk.flapTimer = 4.6 + Math.abs(Math.sin(this.timeAcc * 1.37)) * 3;
    }
    let wingAngle = 0.13 + Math.sin(this.timeAcc * 1.8) * 0.025;
    if (hawk.flapBurstRemaining > 0) {
      const prevCycles = Math.floor(hawk.flapPhase / (Math.PI * 2));
      hawk.flapPhase += dt * 11.5;
      const nowCycles = Math.floor(hawk.flapPhase / (Math.PI * 2));
      if (nowCycles > prevCycles) {
        hawk.flapBurstRemaining = Math.max(0, hawk.flapBurstRemaining - 1);
      }
      wingAngle = 0.1 + Math.sin(hawk.flapPhase) * 0.52;
    }
    if (hawk.leftWing) hawk.leftWing.rotation.z = -wingAngle;
    if (hawk.rightWing) hawk.rightWing.rotation.z = wingAngle;
    if (hawk.tailGroup) {
      hawk.tailGroup.rotation.z = -hawk.bankAngle * 0.45 + Math.sin(this.timeAcc * 2.1) * 0.04;
      hawk.tailGroup.rotation.x = THREE3.MathUtils.clamp(-hawk.velocity.y * 0.08, -0.22, 0.22);
    }
    if (hawk.headGroup) {
      hawk.headGroup.rotation.y = Math.sin(this.timeAcc * 0.9) * 0.16;
    }
  }
  updateLandingMarker() {
    if (this.sim.screen !== "playing" || this.sim.kiteStatus === "snapped") {
      this.landingRing.visible = false;
      return;
    }
    const kx = this.sim.kitePos.x;
    const kz = this.sim.kitePos.z;
    const gy = getTerrainHeight(kx, kz);
    const alt = this.sim.kitePos.y - gy;
    if (alt > 5.5 && this.sim.kiteStatus !== "landed" && this.sim.kiteStatus !== "crashed") {
      this.landingRing.visible = false;
      return;
    }
    this.landingRing.visible = true;
    this.landingRing.position.set(kx, gy + 0.06, kz);
    const normal = getTerrainNormal(kx, kz);
    this.landingRing.quaternion.setFromUnitVectors(new THREE3.Vector3(0, 1, 0), normal);
    const proximity = 1 - THREE3.MathUtils.clamp(alt / 5.5, 0, 1);
    this.landingRingMat.opacity = this.sim.kiteStatus === "landed" || this.sim.kiteStatus === "crashed" ? 0.58 : 0.18 + proximity * 0.45;
    this.landingRingMat.color.setHex(
      this.sim.kiteStatus === "crashed" ? 14041130 : this.sim.kiteStatus === "landed" || this.sim.landingReady ? 2537604 : 16773577
    );
    const ringScale = 0.8 + proximity * 0.45;
    this.landingRing.scale.setScalar(ringScale);
  }
  updateKiteLines() {
    const snapped = this.sim.kiteStatus === "snapped";
    const spec = LINE_SPECS[this.sim.lineWeight];
    const pickLineColor = (health, snagged, severity) => {
      if (snagged && severity === "deep") return 13916959;
      if (snagged && severity === "foliage") return 9402916;
      if (health < 0.45) return 12072996;
      if (health < 0.72) return 10116125;
      return spec.colorHex;
    };
    this.leftLineMat.color.setHex(
      pickLineColor(this.sim.leftLineHealth, this.sim.leftSnag.active, this.sim.leftSnag.severity)
    );
    this.rightLineMat.color.setHex(
      pickLineColor(this.sim.rightLineHealth, this.sim.rightSnag.active, this.sim.rightSnag.severity)
    );
    const startL = new THREE3.Vector3();
    const startR = new THREE3.Vector3();
    this.leftEyeletAnchor.getWorldPosition(startL);
    this.rightEyeletAnchor.getWorldPosition(startR);
    const kScale = this.KITE_SCALE;
    const endL = new THREE3.Vector3(-0.32 * kScale, 0.06 * kScale, 0.28 * kScale).applyQuaternion(this.sim.kiteQuat).add(this.sim.kitePos);
    const endR = new THREE3.Vector3(0.32 * kScale, 0.06 * kScale, 0.28 * kScale).applyQuaternion(this.sim.kiteQuat).add(this.sim.kitePos);
    const slackGap = Math.max(0, this.sim.lineLengthM - this.sim.actualDistM);
    const slackSag = this.sim.slackAmount * 1.45 + Math.min(2.2, slackGap * 0.35);
    const weightSagVisual = this.sim.lineWeightSag * 1.95;
    const sagAmount = spec.sagFactor * 1.35 * Math.max(0.03, 1 - Math.min(1, this.sim.tensionRatio * 1.15)) + slackSag + weightSagVisual;
    const vibAmp = this.sim.tensionRatio > 0.7 ? (this.sim.tensionRatio - 0.7) * 0.055 : 0;
    const weightScale = spec.thickness / 0.019;
    if (snapped) {
      for (let i = 0; i < this.LINE_SEGS; i++) {
        this.leftLineSegments[i].visible = false;
        this.rightLineSegments[i].visible = false;
      }
      return;
    }
    const leftSnagged = this.sim.leftSnag.active;
    const rightSnagged = this.sim.rightSnag.active;
    if (!leftSnagged && !rightSnagged) {
      this.layoutBraidedSegments(
        startL,
        startR,
        endL,
        endR,
        sagAmount,
        vibAmp,
        weightScale,
        this.sim.cumulativeTwistRad,
        true
      );
    } else {
      this.layoutSingleLine(
        this.leftLineSegments,
        startL,
        leftSnagged ? this.sim.leftSnag.pivot : null,
        endL,
        leftSnagged ? sagAmount * 0.35 : sagAmount,
        vibAmp,
        weightScale,
        1
      );
      this.layoutSingleLine(
        this.rightLineSegments,
        startR,
        rightSnagged ? this.sim.rightSnag.pivot : null,
        endR,
        rightSnagged ? sagAmount * 0.35 : sagAmount,
        vibAmp,
        weightScale,
        -1
      );
    }
  }
  layoutSingleLine(segments, start, pivot, end, sag, vib, weightScale, vibSign) {
    const n = this.LINE_SEGS;
    const up = new THREE3.Vector3(0, 1, 0);
    const prev = new THREE3.Vector3();
    const next = new THREE3.Vector3();
    const dir = new THREE3.Vector3();
    const mid = new THREE3.Vector3();
    const d1 = pivot ? Math.max(0.2, start.distanceTo(pivot)) : 0;
    const d2 = pivot ? Math.max(0.2, pivot.distanceTo(end)) : 1;
    const splitFrac = pivot ? THREE3.MathUtils.clamp(d1 / (d1 + d2), 0.12, 0.88) : 0;
    const n1 = pivot ? Math.max(4, Math.min(n - 4, Math.round(n * splitFrac))) : 0;
    const n2 = n - n1;
    const evalPt = (idx, out) => {
      const globalT = idx / n;
      if (pivot) {
        if (idx <= n1) {
          const u = idx / n1;
          out.lerpVectors(start, pivot, u);
          out.y -= Math.sin(u * Math.PI) * sag * splitFrac;
        } else {
          const u = (idx - n1) / n2;
          out.lerpVectors(pivot, end, u);
          out.y -= Math.sin(u * Math.PI) * sag * (1 - splitFrac);
        }
      } else {
        out.lerpVectors(start, end, globalT);
        out.y -= Math.sin(globalT * Math.PI) * sag;
      }
      if (vib > 0 && idx > 0 && idx < n && (!pivot || idx !== n1)) {
        out.x += Math.sin(globalT * Math.PI * 3 + this.timeAcc * 45) * vib * vibSign;
      }
      if (idx > 1 && idx < n - 1) {
        const minY = getTerrainHeight(out.x, out.z) + 0.04;
        if (out.y < minY) out.y = minY;
      }
    };
    for (let i = 0; i < n; i++) {
      evalPt(i, prev);
      evalPt(i + 1, next);
      const tMid = (i + 0.5) / n;
      const radius = THREE3.MathUtils.lerp(26e-4, 85e-4, tMid) * weightScale;
      const seg = segments[i];
      seg.visible = true;
      mid.addVectors(prev, next).multiplyScalar(0.5);
      dir.subVectors(next, prev);
      const len = Math.max(1e-3, dir.length());
      dir.divideScalar(len);
      seg.position.copy(mid);
      seg.quaternion.setFromUnitVectors(up, dir);
      seg.scale.set(radius, len, radius);
    }
  }
  layoutBraidedSegments(startL, startR, endL, endR, sag, vib, weightScale, twistRad, visible) {
    const n = this.LINE_SEGS;
    if (!visible) {
      for (let i = 0; i < n; i++) {
        this.leftLineSegments[i].visible = false;
        this.rightLineSegments[i].visible = false;
      }
      return;
    }
    const startMid = new THREE3.Vector3().addVectors(startL, startR).multiplyScalar(0.5);
    const endMid = new THREE3.Vector3().addVectors(endL, endR).multiplyScalar(0.5);
    const chord = new THREE3.Vector3().subVectors(endMid, startMid);
    const chordLen = Math.max(0.1, chord.length());
    const chordDir = chord.clone().divideScalar(chordLen);
    const startDiff = new THREE3.Vector3().subVectors(startR, startL);
    const endDiff = new THREE3.Vector3().subVectors(endR, endL);
    const halfSepStart = startDiff.length() * 0.5;
    const halfSepEnd = endDiff.length() * 0.5;
    let uAxis = startDiff.clone().addScaledVector(chordDir, -startDiff.dot(chordDir));
    if (uAxis.lengthSq() < 1e-5) uAxis.set(1, 0, 0);
    else uAxis.normalize();
    const vAxis = new THREE3.Vector3().crossVectors(chordDir, uAxis).normalize();
    const absTurns = Math.abs(twistRad / (Math.PI * 2));
    const braidFactor = THREE3.MathUtils.clamp(absTurns / 0.5, 0, 1);
    const braidRadius = THREE3.MathUtils.lerp(0.11, 0.036, THREE3.MathUtils.clamp((absTurns - 1) / 5, 0, 1));
    const up = new THREE3.Vector3(0, 1, 0);
    const prevL = new THREE3.Vector3();
    const nextL = new THREE3.Vector3();
    const prevR = new THREE3.Vector3();
    const nextR = new THREE3.Vector3();
    const dir = new THREE3.Vector3();
    const mid = new THREE3.Vector3();
    const evalPointPair = (t, outL, outR) => {
      const center = new THREE3.Vector3().lerpVectors(startMid, endMid, t);
      center.y -= Math.sin(t * Math.PI) * sag;
      if (absTurns < 0.08) {
        outL.lerpVectors(startL, endL, t);
        outR.lerpVectors(startR, endR, t);
        outL.y -= Math.sin(t * Math.PI) * sag;
        outR.y -= Math.sin(t * Math.PI) * sag;
      } else {
        const u = THREE3.MathUtils.clamp((t - 0.14) / 0.78, 0, 1);
        const smoothU = u * u * (3 - 2 * u);
        const phi = twistRad * smoothU;
        const rampIn = THREE3.MathUtils.smoothstep(t, 0.04, 0.36);
        const rampOut = THREE3.MathUtils.smoothstep(1 - t, 0.02, 0.24);
        const pinchEnv = rampIn * rampOut;
        const linearSep = THREE3.MathUtils.lerp(halfSepStart, halfSepEnd, t);
        const halfSep = THREE3.MathUtils.lerp(linearSep, braidRadius, braidFactor * pinchEnv);
        const offsetVec = new THREE3.Vector3().addScaledVector(uAxis, Math.cos(phi) * halfSep).addScaledVector(vAxis, Math.sin(phi) * halfSep);
        outL.copy(center).sub(offsetVec);
        outR.copy(center).add(offsetVec);
      }
      if (vib > 0) {
        const wave = Math.sin(t * Math.PI * 3 + this.timeAcc * 45) * vib;
        outL.x += wave;
        outR.x -= wave;
      }
      if (t > 0.03 && t < 0.98) {
        const minYL = getTerrainHeight(outL.x, outL.z) + 0.04;
        const minYR = getTerrainHeight(outR.x, outR.z) + 0.04;
        if (outL.y < minYL) outL.y = minYL;
        if (outR.y < minYR) outR.y = minYR;
      }
    };
    for (let i = 0; i < n; i++) {
      const t0 = i / n;
      const t1 = (i + 1) / n;
      const tMid = (t0 + t1) * 0.5;
      evalPointPair(t0, prevL, prevR);
      evalPointPair(t1, nextL, nextR);
      const radius = THREE3.MathUtils.lerp(26e-4, 85e-4, tMid) * weightScale;
      const segL = this.leftLineSegments[i];
      segL.visible = true;
      mid.addVectors(prevL, nextL).multiplyScalar(0.5);
      dir.subVectors(nextL, prevL);
      const lenL = Math.max(1e-3, dir.length());
      dir.divideScalar(lenL);
      segL.position.copy(mid);
      segL.quaternion.setFromUnitVectors(up, dir);
      segL.scale.set(radius, lenL, radius);
      const segR = this.rightLineSegments[i];
      segR.visible = true;
      mid.addVectors(prevR, nextR).multiplyScalar(0.5);
      dir.subVectors(nextR, prevR);
      const lenR = Math.max(1e-3, dir.length());
      dir.divideScalar(lenR);
      segR.position.copy(mid);
      segR.quaternion.setFromUnitVectors(up, dir);
      segR.scale.set(radius, lenR, radius);
    }
  }
  render() {
    this.renderer.render(this.scene, this.camera);
  }
  handleResize() {
    const parent = this.renderer.domElement.parentElement;
    const width = parent ? parent.clientWidth : window.innerWidth;
    const height = parent ? parent.clientHeight : window.innerHeight;
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }
  dispose() {
    this.renderer.dispose();
  }
};

// src/main.ts
async function bootstrap() {
  const canvas = document.getElementById("game-canvas");
  if (!canvas) throw new Error("Missing #game-canvas");
  const savedData = await loadPersistentData();
  const initialPilot = await profileService.init(savedData.bestScore, savedData.bestTimeSec);
  const audio = new AudioEngine();
  const music = new MusicEngine();
  audio.init(savedData.muted);
  music.prepare(savedData.music);
  music.setMuted(savedData.muted);
  audio.setUnlockListener(() => music.unlock());
  let hud;
  let world;
  let paused = false;
  const getRunSnapshot = () => ({
    score: Math.floor(sim.score),
    bestCombo: sim.bestCombo,
    bestComboMultiplier: sim.bestComboMultiplier,
    flightTimeSec: sim.flightTimeSec,
    tricksCount: sim.tricksCount,
    gatesCleared: sim.gatesCleared,
    landingsCount: sim.landingsCount,
    crashesCount: sim.crashesCount
  });
  const refreshProfileUi = () => {
    const active = profileService.getActivePilot();
    sim.bestScore = active.stats.highScore;
    sim.bestTimeSec = active.stats.bestFlightTimeSec;
    const notice = profileService.consumeAuthNotice();
    if (notice) {
      hud?.setSignedIn(false);
      hud?.setAuthError(notice);
      hud?.showToast(notice, "info");
    }
    hud?.syncPilotProfile(active, profileService.getLeaderboard(12), profileService.isLeaderboardOffline());
  };
  const sim = new KiteSimulation({
    onLineSnap: () => {
      audio.playSnap();
      world.spawnBurst(sim.kitePos, 15227456, 18);
      void profileService.recordCompletedRun(getRunSnapshot()).then(({ isNewBest }) => {
        hud?.setNewBestFlag(isNewBest);
        refreshProfileUi();
      });
      persistRecords();
    },
    onLineSnag: (_side, severity, pivot) => {
      audio.playImpact(severity === "deep" ? 5.5 : 2.6);
      world.spawnBurst(pivot, severity === "deep" ? 14256683 : 5023324, severity === "deep" ? 12 : 8);
      pulseGamepadHaptic(severity === "deep" ? 0.55 : 0.25, severity === "deep" ? 0.4 : 0.15, 110);
    },
    onLineUnsnag: (_side, pulledLoose, pivot) => {
      audio.playClick();
      world.spawnBurst(pivot, pulledLoose ? 7260538 : 10217182, pulledLoose ? 9 : 7);
    },
    onPanelTear: () => {
      audio.playPanelTear();
      world.spawnBurst(sim.kitePos, 15915441, 10);
    },
    onImpact: (severity) => {
      audio.playImpact(severity);
      world.spawnBurst(sim.kitePos, 14205861, 12);
      pulseGamepadHaptic(0.45, Math.min(0.7, severity * 0.08), 120);
    },
    onWaterSplash: (pos) => {
      audio.playWaterSplash();
      world.spawnBurst(pos, 5431531, 24);
      world.spawnBurst(pos, 16777215, 14);
    },
    onTangle: () => {
      audio.playPanelTear();
      world.spawnBurst(sim.kitePos, 3902546, 14);
    },
    onRescueComplete: () => {
      audio.playSnip();
      world.spawnBurst(sim.kitePos, 7137500, 22);
    },
    onBirdHit: () => {
      audio.playChirp();
      world.spawnBurst(sim.kitePos, 16773328, 12);
    },
    onGoldenBirdHit: (ev) => {
      audio.playGoldenBirdChime(sim.comboCount);
      world.spawnBurst(ev.position, 16766784, 26);
      world.spawnBurst(ev.position, 16777215, 12);
      pulseGamepadHaptic(0.22, 0.16, 85);
      void profileService.syncLiveRecords(getRunSnapshot()).then(() => refreshProfileUi());
      persistRecords();
    },
    onGateCleared: (ev) => {
      audio.playGateChime(ev.sequenceIndex, sim.comboCount, ev.patternComplete);
      world.spawnGateClearEffect(ev.position, ev.hue, ev.patternComplete);
      world.spawnBurst(sim.kitePos, ev.patternComplete ? 16774056 : 16769149, ev.patternComplete ? 24 : 14);
      pulseGamepadHaptic(0.18, ev.patternComplete ? 0.25 : 0.08, 70);
      void profileService.syncLiveRecords(getRunSnapshot()).then(() => refreshProfileUi());
      persistRecords();
    },
    onTrick: (trick) => {
      audio.playTrickChime(sim.comboCount);
      world.spawnBurst(sim.kitePos, 9103064, 12);
      pulseGamepadHaptic(0.16, 0.08, 60);
      if (trick.totalPoints >= 150) {
        void profileService.syncLiveRecords(getRunSnapshot()).then(() => refreshProfileUi());
        persistRecords();
      }
    },
    onLanding: () => {
      audio.playLandingChime();
      world.spawnBurst(sim.kitePos, 11067530, 14);
      void profileService.syncLiveRecords(getRunSnapshot()).then(() => refreshProfileUi());
      persistRecords();
    },
    onStageComplete: (_stageNumber, tourComplete) => {
      audio.playGateChime(7, 3, true);
      world.spawnBurst(sim.kitePos, tourComplete ? 16771189 : 5691802, 32);
      pulseGamepadHaptic(0.3, 0.35, 160);
      void profileService.recordCompletedRun(getRunSnapshot()).then(({ isNewBest }) => {
        hud?.setNewBestFlag(isNewBest);
        refreshProfileUi();
      });
      persistRecords();
    },
    onStageFailed: () => {
      void profileService.recordCompletedRun(getRunSnapshot()).then(({ isNewBest }) => {
        hud?.setNewBestFlag(isNewBest);
        refreshProfileUi();
      });
      persistRecords();
    },
    onToast: (msg, tone) => {
      hud?.showToast(msg, tone);
    }
  });
  sim.bestScore = Math.max(savedData.bestScore, initialPilot.stats.highScore);
  sim.bestTimeSec = Math.max(savedData.bestTimeSec, initialPilot.stats.bestFlightTimeSec);
  sim.progressiveHighestUnlocked = savedData.progressiveHighestUnlocked;
  sim.progressiveTourCompleted = savedData.progressiveTourCompleted;
  sim.setLineSet(savedData.preferredLine, savedData.preferredLength);
  sim.applySettings(savedData.settings);
  if (savedData.preferredMode === "progressive") {
    sim.setGameMode("progressive", savedData.progressiveStageIndex);
  } else {
    sim.setGameMode("regular", savedData.progressiveStageIndex);
    sim.setLevel(savedData.preferredLevel);
  }
  world = new PassWorld(canvas, sim);
  const persistRecords = () => {
    const active = profileService.getActivePilot();
    void savePersistentData({
      bestScore: Math.max(savedData.bestScore, active.stats.highScore, Math.floor(sim.score), sim.bestScore),
      bestTimeSec: Math.max(savedData.bestTimeSec, active.stats.bestFlightTimeSec, sim.flightTimeSec, sim.bestTimeSec),
      preferredMode: sim.gameMode,
      preferredLine: sim.lineWeight,
      preferredLength: sim.lineLengthId,
      preferredLevel: sim.levelId,
      progressiveStageIndex: sim.progressiveStageIndex,
      progressiveHighestUnlocked: sim.progressiveHighestUnlocked,
      progressiveTourCompleted: sim.progressiveTourCompleted,
      muted: audio.isMuted(),
      settings: sim.settings,
      music: music.getSettings()
    });
  };
  const applyAllSound = (muted) => {
    audio.setMuted(muted);
    music.setMuted(muted);
    audio.unlock();
    if (!muted) audio.playClick();
    hud.setAllSound(muted);
    persistRecords();
  };
  hud = new HudOverlay(
    sim.lineWeight,
    sim.lineLengthId,
    sim.levelId,
    sim.settings,
    {
      onSelectMode: (mode, stageIndex) => {
        audio.unlock();
        audio.playClick();
        sim.setGameMode(mode, stageIndex);
        world.syncLevelVisuals(sim.levelId);
        persistRecords();
      },
      onSelectLine: (weight) => {
        audio.unlock();
        audio.playClick();
        sim.setLineSet(weight, sim.lineLengthId);
        persistRecords();
      },
      onSelectLength: (lengthId) => {
        audio.unlock();
        audio.playClick();
        sim.setLineSet(sim.lineWeight, lengthId);
        persistRecords();
      },
      onSelectLevel: (levelId) => {
        audio.unlock();
        audio.playClick();
        sim.setLevel(levelId);
        world.syncLevelVisuals(levelId);
        persistRecords();
      },
      onLaunch: (weight, lengthId, levelId) => {
        audio.unlock();
        audio.playClick();
        hud.setSettingsOpen(false);
        hud.setProfileOpen(false);
        hud.setNewBestFlag(false);
        sim.launch(weight, lengthId, levelId);
        world.syncLevelVisuals(sim.levelId);
        updateTouchGamepad(true, false, sim.settings.controlScheme);
        persistRecords();
      },
      onNextStage: () => {
        audio.unlock();
        audio.playClick();
        hud.setSettingsOpen(false);
        hud.setProfileOpen(false);
        hud.setNewBestFlag(false);
        const nextIdx = Math.min(PROGRESSIVE_STAGES.length - 1, sim.progressiveStageIndex + 1);
        sim.launchProgressive(nextIdx, sim.lineWeight, sim.lineLengthId);
        hud.setGameMode("progressive", nextIdx, sim.progressiveHighestUnlocked, sim.progressiveTourCompleted);
        world.syncLevelVisuals(sim.levelId);
        updateTouchGamepad(true, false, sim.settings.controlScheme);
        persistRecords();
      },
      onRetryStage: () => {
        audio.unlock();
        audio.playClick();
        hud.setSettingsOpen(false);
        hud.setProfileOpen(false);
        hud.setNewBestFlag(false);
        sim.launchProgressive(sim.progressiveStageIndex, sim.lineWeight, sim.lineLengthId);
        world.syncLevelVisuals(sim.levelId);
        updateTouchGamepad(true, false, sim.settings.controlScheme);
        persistRecords();
      },
      onPlayTourAgain: () => {
        audio.unlock();
        audio.playClick();
        hud.setSettingsOpen(false);
        hud.setProfileOpen(false);
        hud.setNewBestFlag(false);
        sim.launchProgressive(0, sim.lineWeight, sim.lineLengthId);
        hud.setGameMode("progressive", 0, sim.progressiveHighestUnlocked, sim.progressiveTourCompleted);
        world.syncLevelVisuals(sim.levelId);
        updateTouchGamepad(true, false, sim.settings.controlScheme);
        persistRecords();
      },
      onToggleMute: () => {
        applyAllSound(!audio.isMuted());
      },
      onSetAllSound: (muted) => {
        applyAllSound(muted);
      },
      onOpenSetup: () => {
        audio.unlock();
        audio.playClick();
        if (sim.screen === "playing" && (sim.score > 0 || sim.flightTimeSec >= 2)) {
          void profileService.syncLiveRecords(getRunSnapshot()).then(() => refreshProfileUi());
        }
        sim.screen = "title";
        hud.setGameMode(sim.gameMode, sim.progressiveStageIndex, sim.progressiveHighestUnlocked, sim.progressiveTourCompleted);
        updateTouchGamepad(false, false, sim.settings.controlScheme);
      },
      onDeployDrone: () => {
        audio.unlock();
        audio.playClick();
        hud.setSettingsOpen(false);
        hud.setProfileOpen(false);
        sim.deployRescueDrone();
      },
      onResetLaunch: () => {
        audio.unlock();
        audio.playClick();
        hud.setSettingsOpen(false);
        hud.setProfileOpen(false);
        sim.resetToCleanLaunch();
        updateTouchGamepad(true, false, sim.settings.controlScheme);
      },
      onMusicChange: (choice) => {
        audio.unlock();
        music.setChoice(choice);
        persistRecords();
      },
      onMusicFile: (file) => {
        audio.unlock();
        void music.loadCustomFile(file).then((ok) => {
          if (!ok) {
            hud.showToast("That audio file could not be played. Choose an mp3, wav, or ogg.", "info");
            return;
          }
          hud.setMusic(music.getSettings());
          persistRecords();
          hud.showToast(`Playing ${file.name}`, "info");
        });
      },
      onSettingsChange: (nextSettings) => {
        sim.applySettings(nextSettings);
        if (sim.screen === "playing") {
          sim.bridlePitchDeg = nextSettings.bridlePresetDeg;
          const needsDrone = sim.kiteStatus === "tangled" || sim.kiteStatus === "crashed" || sim.kiteStatus === "snapped";
          updateTouchGamepad(!hud.isAnyModalOpen(), needsDrone, nextSettings.controlScheme);
        }
        persistRecords();
      },
      onSettingsOpenChange: () => {
        paused = hud.isAnyModalOpen();
        music.setGamePaused(paused);
        if (sim.screen === "playing") {
          const needsDrone = sim.kiteStatus === "tangled" || sim.kiteStatus === "crashed" || sim.kiteStatus === "snapped";
          updateTouchGamepad(!paused, needsDrone, sim.settings.controlScheme);
        }
      },
      onPauseOpenChange: () => {
        paused = hud.isAnyModalOpen();
        music.setGamePaused(paused);
        if (sim.screen === "playing") {
          const needsDrone = sim.kiteStatus === "tangled" || sim.kiteStatus === "crashed" || sim.kiteStatus === "snapped";
          updateTouchGamepad(!paused, needsDrone, sim.settings.controlScheme);
        }
      },
      onControlsOpenChange: () => {
        paused = hud.isAnyModalOpen();
        music.setGamePaused(paused);
        if (sim.screen === "playing") {
          const needsDrone = sim.kiteStatus === "tangled" || sim.kiteStatus === "crashed" || sim.kiteStatus === "snapped";
          updateTouchGamepad(!paused, needsDrone, sim.settings.controlScheme);
        }
      },
      onProfileOpenChange: (open) => {
        paused = hud.isAnyModalOpen();
        music.setGamePaused(paused);
        if (open) {
          if (sim.screen === "playing" && (sim.score > 0 || sim.flightTimeSec >= 1)) {
            void profileService.syncLiveRecords(getRunSnapshot()).then(() => refreshProfileUi());
          } else {
            refreshProfileUi();
          }
        }
        if (sim.screen === "playing") {
          const needsDrone = sim.kiteStatus === "tangled" || sim.kiteStatus === "crashed" || sim.kiteStatus === "snapped";
          updateTouchGamepad(!paused, needsDrone, sim.settings.controlScheme);
        }
      },
      onSignInPilot: (callsign, password) => {
        audio.unlock();
        audio.playClick();
        void profileService.signInAccount(callsign, password).then((res) => {
          if (!res.ok) {
            hud.setAuthError(res.message);
            return;
          }
          hud.setSignedIn(true, res.pilot.callsign);
          refreshProfileUi();
          hud.showToast(`Signed in as ${res.pilot.callsign}`, "info");
        });
      },
      onCreatePilot: (callsign, password) => {
        audio.unlock();
        audio.playClick();
        void profileService.createAccount(callsign, password).then((res) => {
          if (!res.ok) {
            hud.setAuthError(res.message);
            return;
          }
          hud.setSignedIn(true, res.pilot.callsign);
          refreshProfileUi();
          hud.showToast(`Welcome, Pilot ${res.pilot.callsign}!`, "info");
        });
      },
      onSignOutPilot: () => {
        audio.unlock();
        audio.playClick();
        void profileService.signOutAccount().then(() => {
          hud.setSignedIn(false);
          refreshProfileUi();
          hud.showToast("Signed out. Sign in again to save scores to the leaderboard.", "info");
        });
      }
    },
    sim.gameMode,
    sim.progressiveStageIndex,
    sim.progressiveHighestUnlocked,
    sim.progressiveTourCompleted
  );
  hud.setMusic(savedData.music);
  hud.setAllSound(savedData.muted);
  refreshProfileUi();
  hud.setSignedIn(profileService.isSignedIn(), profileService.getActivePilot().callsign);
  window.setInterval(() => {
    void profileService.refreshLeaderboard().then(() => refreshProfileUi());
  }, 8e3);
  const bootTelemetry = sim.getTelemetry();
  bootTelemetry.muted = savedData.muted;
  hud.update(bootTelemetry, 0);
  void world.loadModels();
  registerAutoSave(() => {
    const active = profileService.getActivePilot();
    return {
      bestScore: Math.max(savedData.bestScore, active.stats.highScore, Math.floor(sim.score), sim.bestScore),
      bestTimeSec: Math.max(savedData.bestTimeSec, active.stats.bestFlightTimeSec, sim.flightTimeSec, sim.bestTimeSec),
      preferredMode: sim.gameMode,
      preferredLine: sim.lineWeight,
      preferredLength: sim.lineLengthId,
      preferredLevel: sim.levelId,
      progressiveStageIndex: sim.progressiveStageIndex,
      progressiveHighestUnlocked: sim.progressiveHighestUnlocked,
      progressiveTourCompleted: sim.progressiveTourCompleted,
      muted: audio.isMuted(),
      settings: sim.settings,
      music: music.getSettings()
    };
  });
  const keys = /* @__PURE__ */ new Set();
  const forcedInput = {};
  const mouseReticle = document.getElementById("mouse-flight-reticle");
  let pointerDown = false;
  let pointerSteer = 0;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let mouseActive = false;
  let mouseNdcX = 0;
  let mouseNdcY = 0;
  let mouseClientX = -100;
  let mouseClientY = -100;
  let mouseLeftHeld = false;
  let mouseLeftDownTime = 0;
  let mouseLeftDownX = 0;
  let mouseLeftDownY = 0;
  let mouseLeftDragged = false;
  let mouseRightHeld = false;
  let mouseSnapStallTimer = 0;
  let mousePopLaunchTimer = 0;
  let padSnapStallTimer = 0;
  let padPopLaunchTimer = 0;
  let reticlePulseTimer = 0;
  let smoothedMouseSteer = 0;
  let prevMouseHeadingPsi = 0;
  let smoothedHeadingRate = 0;
  let mouseTurnSign = 1;
  const kiteScreenProj = new THREE4.Vector3();
  const mouseRaycaster = new THREE4.Raycaster();
  const mouseNdcVec = new THREE4.Vector2();
  const mouseOriginRel = new THREE4.Vector3();
  const mouseTargetPos = new THREE4.Vector3();
  const mouseRVec = new THREE4.Vector3();
  const mouseERight = new THREE4.Vector3();
  const mouseEUp = new THREE4.Vector3();
  const mouseLastValidRight = new THREE4.Vector3(1, 0, 0);
  const mouseToTarget = new THREE4.Vector3();
  const mouseWorldUp = new THREE4.Vector3(0, 1, 0);
  let popLatch = false;
  let quickTrickLatch = "none";
  let prevPadButtons = [];
  let lastHapticTime = 0;
  let lastWalkBackTapTime = 0;
  let walkBackBurstTimer = 0;
  let walkBackSprintHeld = false;
  const isWalkBackKey = (code) => {
    if (sim.settings.controlScheme === "symmetric") {
      return code === "KeyX" || code === "Period" || code === "ArrowDown";
    }
    return code === "KeyS" || code === "ArrowDown" || code === "S";
  };
  const hasAnyWalkBackKeyHeld = () => {
    if (sim.settings.controlScheme === "symmetric") {
      return keys.has("KeyX") || keys.has("Period") || keys.has("ArrowDown");
    }
    return keys.has("KeyS") || keys.has("ArrowDown") || keys.has("S");
  };
  const pulseMouseReticle = () => {
    reticlePulseTimer = 0.22;
  };
  const updateMouseCoords = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      mouseNdcX = (clientX - rect.left) / rect.width * 2 - 1;
      mouseNdcY = -((clientY - rect.top) / rect.height * 2 - 1);
      mouseClientX = clientX - rect.left;
      mouseClientY = clientY - rect.top;
      mouseActive = true;
    }
  };
  const pulseGamepadHaptic = (weak, strong, durationMs) => {
    const now = performance.now();
    if (now - lastHapticTime < 90) return;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad) continue;
      const actuator = pad.vibrationActuator;
      if (actuator?.playEffect) {
        lastHapticTime = now;
        try {
          void actuator.playEffect("dual-rumble", {
            duration: durationMs,
            strongMagnitude: THREE4.MathUtils.clamp(strong, 0, 1),
            weakMagnitude: THREE4.MathUtils.clamp(weak, 0, 1)
          });
        } catch {
        }
        break;
      }
    }
  };
  const syncConnectedGamepad = (autoSwitch = false) => {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let found = null;
    for (const p of pads) {
      if (p && p.connected) {
        found = p;
        break;
      }
    }
    sim.gamepadConnected = Boolean(found);
    sim.gamepadName = found ? found.id : null;
    hud.setGamepadStatus(sim.gamepadConnected, sim.gamepadName);
    if (found && autoSwitch && sim.settings.controlScheme !== "dualsense") {
      sim.settings.controlScheme = "dualsense";
      hud.setControlScheme("dualsense");
      const isDualSense = /dualsense|054c|playstation|wireless controller|sony/i.test(found.id);
      hud.showToast(
        isDualSense ? "PS5 DualSense Connected \u2014 Control Map Active!" : "Controller Connected \u2014 DualSense Map Active!",
        "info"
      );
      persistRecords();
    }
  };
  window.addEventListener("gamepadconnected", () => {
    syncConnectedGamepad(true);
  });
  window.addEventListener("gamepaddisconnected", () => {
    syncConnectedGamepad(false);
    hud.showToast("Controller disconnected \u2014 Keyboard active", "info");
  });
  syncConnectedGamepad(false);
  const onKeyDown = (e) => {
    const target = e.target;
    const isTextInput = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLElement && target.isContentEditable;
    if (e.code === "Escape" && hud.isProfileOpen()) {
      e.preventDefault();
      audio.playClick();
      hud.setProfileOpen(false);
      return;
    }
    if (e.code === "Escape" && hud.isControlsOpen()) {
      e.preventDefault();
      audio.playClick();
      hud.setControlsOpen(false);
      return;
    }
    if (isTextInput || hud.isProfileOpen() || hud.isControlsOpen()) {
      return;
    }
    audio.unlock();
    const wasDown = keys.has(e.code);
    keys.add(e.code);
    if (e.code === "Escape") {
      e.preventDefault();
      audio.playClick();
      if (hud.isSettingsOpen()) {
        hud.setSettingsOpen(false);
      } else if (hud.isPauseOpen()) {
        hud.setPauseOpen(false);
      } else if (sim.screen === "playing") {
        hud.setPauseOpen(true);
      } else {
        hud.toggleSettings();
      }
      return;
    }
    if (e.code === "Tab") {
      e.preventDefault();
      audio.playClick();
      hud.toggleSettings();
      return;
    }
    if (hud.isSettingsOpen() || hud.isPauseOpen() || hud.isControlsOpen()) return;
    if (!e.repeat && !wasDown && sim.screen === "playing" && isWalkBackKey(e.code)) {
      const nowMs = performance.now();
      if (nowMs - lastWalkBackTapTime <= 340) {
        walkBackBurstTimer = 0.85;
        walkBackSprintHeld = true;
        lastWalkBackTapTime = 0;
      } else {
        lastWalkBackTapTime = nowMs;
      }
    }
    if (e.code === "KeyC" && sim.screen === "playing") {
      audio.playClick();
      hud.toggleCombos();
    }
    if (e.code === "KeyT") {
      sim.deployRescueDrone();
    }
    if (e.code === "KeyR") {
      audio.playClick();
      sim.resetToCleanLaunch();
      updateTouchGamepad(true, false, sim.settings.controlScheme);
    }
    if (sim.settings.controlScheme === "symmetric") {
      if (sim.screen === "playing") {
        if (e.code === "KeyQ") {
          quickTrickLatch = keys.has("Semicolon") ? "axel-right" : "axel-left";
        } else if (e.code === "KeyE") {
          quickTrickLatch = "fade";
        } else if (e.code === "KeyF") {
          quickTrickLatch = "turtle";
        }
      }
    } else if (e.code === "KeyF") {
      popLatch = true;
    }
    if (sim.screen === "playing") {
      if (e.code === "Digit1") quickTrickLatch = "axel-left";
      else if (e.code === "Digit2") quickTrickLatch = "axel-right";
      else if (e.code === "Digit3") quickTrickLatch = "turtle";
      else if (e.code === "Digit4") quickTrickLatch = "fade";
      else if (e.code === "Digit5") quickTrickLatch = "lazy-susan";
    }
    if (e.code === "Enter") {
      if (sim.screen !== "playing") {
        if (sim.gameMode === "progressive" && sim.screen === "gameover") {
          if (sim.progressiveStatus === "stage_complete") {
            const nextIdx = Math.min(PROGRESSIVE_STAGES.length - 1, sim.progressiveStageIndex + 1);
            sim.launchProgressive(nextIdx, sim.lineWeight, sim.lineLengthId);
            hud.setGameMode("progressive", nextIdx, sim.progressiveHighestUnlocked, sim.progressiveTourCompleted);
          } else if (sim.progressiveStatus === "tour_complete") {
            sim.launchProgressive(0, sim.lineWeight, sim.lineLengthId);
            hud.setGameMode("progressive", 0, sim.progressiveHighestUnlocked, sim.progressiveTourCompleted);
          } else {
            sim.launchProgressive(sim.progressiveStageIndex, sim.lineWeight, sim.lineLengthId);
          }
        } else {
          sim.launch(sim.lineWeight, sim.lineLengthId, sim.levelId);
        }
        world.syncLevelVisuals(sim.levelId);
        updateTouchGamepad(true, false, sim.settings.controlScheme);
      } else if (sim.kiteStatus === "landed" || sim.kiteStatus === "crashed" || sim.kiteStatus === "tangled") {
        audio.playClick();
        sim.triggerQuickLaunch();
      }
    }
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Quote", "Semicolon", "Period"].includes(e.code)) {
      if (sim.screen === "playing") e.preventDefault();
    }
  };
  const onKeyUp = (e) => {
    keys.delete(e.code);
    if (!hasAnyWalkBackKeyHeld()) {
      walkBackSprintHeld = false;
    }
  };
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", () => {
    keys.clear();
    walkBackBurstTimer = 0;
    walkBackSprintHeld = false;
    lastWalkBackTapTime = 0;
    pointerDown = false;
    pointerSteer = 0;
    mouseLeftHeld = false;
    mouseLeftDragged = false;
    mouseRightHeld = false;
    mouseActive = false;
    smoothedMouseSteer = 0;
  });
  canvas.addEventListener("contextmenu", (e) => {
    if (sim.settings.controlScheme === "mouse" || sim.screen === "playing") {
      e.preventDefault();
    }
  });
  canvas.addEventListener("pointerdown", (e) => {
    audio.unlock();
    updateMouseCoords(e.clientX, e.clientY);
    if (sim.settings.controlScheme === "mouse" && sim.screen === "playing" && !hud.isAnyModalOpen()) {
      if (e.button === 0) {
        if (e.shiftKey) {
          quickTrickLatch = "fade";
          pulseMouseReticle();
        } else if (e.ctrlKey || e.metaKey) {
          if (sim.kiteStatus === "landed" || sim.kiteStatus === "crashed") {
            audio.playClick();
            sim.triggerQuickLaunch();
          } else {
            quickTrickLatch = "turtle";
          }
          pulseMouseReticle();
        } else if (sim.kiteStatus === "landed") {
          audio.playClick();
          sim.triggerQuickLaunch();
          pulseMouseReticle();
        } else {
          mouseLeftHeld = true;
          mouseLeftDownTime = performance.now();
          mouseLeftDownX = e.clientX;
          mouseLeftDownY = e.clientY;
          mouseLeftDragged = false;
          canvas.setPointerCapture?.(e.pointerId);
        }
      } else if (e.button === 2) {
        e.preventDefault();
        mouseRightHeld = true;
        mouseSnapStallTimer = 0.45;
        pulseMouseReticle();
      } else if (e.button === 1) {
        e.preventDefault();
        quickTrickLatch = "fade";
        pulseMouseReticle();
      }
      return;
    }
    pointerDown = true;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    updateMouseCoords(e.clientX, e.clientY);
    if (mouseLeftHeld && !mouseLeftDragged) {
      if (Math.hypot(e.clientX - mouseLeftDownX, e.clientY - mouseLeftDownY) > 10) {
        mouseLeftDragged = true;
      }
    }
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    if (sim.settings.controlScheme !== "mouse" && pointerDown && sim.screen === "playing" && !hud.isAnyModalOpen()) {
      pointerSteer = THREE4.MathUtils.clamp(pointerSteer + dx * 0.014, -1, 1);
      world.addLookDelta(dx * 0.35, dy * 0.35);
    }
  });
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (sim.settings.controlScheme !== "mouse" || sim.screen !== "playing" || hud.isAnyModalOpen()) return;
      e.preventDefault();
      audio.unlock();
      if (e.deltaY > 0) {
        quickTrickLatch = "turtle";
        pulseMouseReticle();
      } else if (e.deltaY < 0) {
        if (sim.kiteStatus === "landed" || sim.kiteStatus === "crashed") {
          audio.playClick();
          sim.triggerQuickLaunch();
        } else {
          popLatch = true;
          mousePopLaunchTimer = 0.22;
        }
        pulseMouseReticle();
      }
    },
    { passive: false }
  );
  const endPointer = (e) => {
    if (e && e.button === 0 && mouseLeftHeld) {
      const heldMs = performance.now() - mouseLeftDownTime;
      const isQuickTap = !mouseLeftDragged && heldMs < 210;
      mouseLeftHeld = false;
      mouseLeftDragged = false;
      if (isQuickTap && sim.settings.controlScheme === "mouse" && sim.screen === "playing" && !hud.isAnyModalOpen() && sim.kiteStatus === "flying" && sim.axelState === "none" && !sim.lazySusanActive) {
        const inTurtle = sim.turtleState === "active";
        if (inTurtle) {
          quickTrickLatch = "lazy-susan";
        } else {
          kiteScreenProj.copy(sim.kitePos).project(world.camera);
          const kiteNdcX = kiteScreenProj.z >= -1 && kiteScreenProj.z <= 1 ? kiteScreenProj.x : 0;
          quickTrickLatch = mouseNdcX >= kiteNdcX ? "axel-right" : "axel-left";
        }
        pulseMouseReticle();
      }
    } else if (!e) {
      mouseLeftHeld = false;
      mouseLeftDragged = false;
    }
    if (!e || e.button === 2) {
      mouseRightHeld = false;
    }
    pointerDown = false;
    pointerSteer = 0;
  };
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", () => endPointer());
  canvas.addEventListener("pointerleave", () => {
    mouseRightHeld = false;
  });
  document.addEventListener("mouseleave", () => {
    if (!mouseLeftHeld) {
      mouseActive = false;
    }
    mouseRightHeld = false;
  });
  window.addEventListener("pointermove", (e) => {
    updateMouseCoords(e.clientX, e.clientY);
    if (mouseLeftHeld && !mouseLeftDragged) {
      if (Math.hypot(e.clientX - mouseLeftDownX, e.clientY - mouseLeftDownY) > 10) {
        mouseLeftDragged = true;
      }
    }
  });
  window.addEventListener("pointerup", (e) => {
    if (e.button === 0 && mouseLeftHeld) {
      mouseLeftHeld = false;
      mouseLeftDragged = false;
    }
    if (e.button === 2) mouseRightHeld = false;
  });
  const onResize = () => world.handleResize();
  window.addEventListener("resize", onResize);
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
  });
  const gatherInput = (dtStep = 1 / 60) => {
    if (mouseSnapStallTimer > 0) mouseSnapStallTimer = Math.max(0, mouseSnapStallTimer - dtStep);
    if (mousePopLaunchTimer > 0) mousePopLaunchTimer = Math.max(0, mousePopLaunchTimer - dtStep);
    if (padSnapStallTimer > 0) padSnapStallTimer = Math.max(0, padSnapStallTimer - dtStep);
    if (padPopLaunchTimer > 0) padPopLaunchTimer = Math.max(0, padPopLaunchTimer - dtStep);
    let steer = 0;
    let leftHandlePull = 0;
    let rightHandlePull = 0;
    let bridlePitchDelta = 0;
    let moveForward = 0;
    let moveStrafe = 0;
    let sprint = false;
    let pullFlare = false;
    let popSlack = popLatch;
    let quickTrick = quickTrickLatch;
    let deployDrone = false;
    popLatch = false;
    quickTrickLatch = "none";
    if (sim.settings.controlScheme === "symmetric") {
      if (keys.has("KeyW") || keys.has("KeyP") || keys.has("ArrowUp")) moveForward += 1;
      if (keys.has("KeyX") || keys.has("Period") || keys.has("ArrowDown")) moveForward -= 1;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) moveStrafe -= 1;
      if (keys.has("Quote") || keys.has("ArrowRight")) moveStrafe += 1;
      if (keys.has("KeyS") || keys.has("S")) leftHandlePull = 1;
      if (keys.has("Semicolon")) rightHandlePull = 1;
      if (leftHandlePull > 0.5 && rightHandlePull > 0.5) {
        pullFlare = true;
      } else {
        steer = rightHandlePull - leftHandlePull;
      }
      if (keys.has("Space") || keys.has(" ")) pullFlare = true;
    } else if (sim.settings.controlScheme === "mouse") {
      if (keys.has("KeyW") || keys.has("ArrowUp") || keys.has("W")) moveForward += 1;
      if (keys.has("KeyS") || keys.has("ArrowDown") || keys.has("S")) moveForward -= 1;
      if (keys.has("KeyA") || keys.has("ArrowLeft") || keys.has("A")) moveStrafe -= 1;
      if (keys.has("KeyD") || keys.has("ArrowRight") || keys.has("D")) moveStrafe += 1;
      if (keys.has("Space") || keys.has(" ")) pullFlare = true;
      if (keys.has("KeyF") || keys.has("F")) popSlack = true;
      let dHeading = sim.headingPsi - prevMouseHeadingPsi;
      while (dHeading > Math.PI) dHeading -= Math.PI * 2;
      while (dHeading < -Math.PI) dHeading += Math.PI * 2;
      const instHeadingRate = dHeading / Math.max(1 / 240, dtStep);
      smoothedHeadingRate = THREE4.MathUtils.lerp(
        smoothedHeadingRate,
        instHeadingRate,
        1 - Math.exp(-18 * dtStep)
      );
      prevMouseHeadingPsi = sim.headingPsi;
      const canMouseSteer = mouseActive && sim.screen === "playing" && !hud.isAnyModalOpen() && sim.kiteStatus !== "landed" && sim.kiteStatus !== "tangled" && sim.kiteStatus !== "rescuing" && sim.kiteStatus !== "snapped" && sim.axelState !== "spinning" && sim.turtleState !== "active" && !sim.lazySusanActive;
      if (canMouseSteer) {
        const radius = Math.max(4, sim.lineSnagged ? sim.actualDistM : sim.lineLengthM);
        mouseNdcVec.set(mouseNdcX, mouseNdcY);
        mouseRaycaster.setFromCamera(mouseNdcVec, world.camera);
        mouseOriginRel.subVectors(mouseRaycaster.ray.origin, sim.hands);
        const rayDir = mouseRaycaster.ray.direction;
        const b = mouseOriginRel.dot(rayDir);
        const c = mouseOriginRel.lengthSq() - radius * radius;
        const disc = Math.max(0, b * b - c);
        const tHit = -b + Math.sqrt(disc);
        mouseTargetPos.copy(mouseRaycaster.ray.origin).addScaledVector(rayDir, Math.max(1, tHit));
        mouseToTarget.subVectors(mouseTargetPos, sim.hands);
        const targetLen = mouseToTarget.length();
        if (targetLen > 0.1) {
          mouseToTarget.divideScalar(targetLen);
        } else {
          mouseToTarget.set(0, 0.3, -0.95).normalize();
        }
        const winLen = Math.hypot(sim.windVector.x, sim.windVector.z);
        const winX = winLen > 0.05 ? sim.windVector.x / winLen : 0;
        const winZ = winLen > 0.05 ? sim.windVector.z / winLen : -1;
        const dotWin = mouseToTarget.x * winX + mouseToTarget.z * winZ;
        const minDotWin = 0.06;
        if (dotWin < minDotWin) {
          const push = minDotWin - dotWin;
          mouseToTarget.x += winX * push;
          mouseToTarget.z += winZ * push;
          mouseToTarget.normalize();
        }
        const maxZenithY = 0.9925;
        if (mouseToTarget.y > maxZenithY) {
          mouseToTarget.y = maxZenithY;
          const horizSq = mouseToTarget.x * mouseToTarget.x + mouseToTarget.z * mouseToTarget.z;
          const wantHoriz = Math.sqrt(Math.max(1e-4, 1 - maxZenithY * maxZenithY));
          if (horizSq > 1e-6) {
            const s = wantHoriz / Math.sqrt(horizSq);
            mouseToTarget.x *= s;
            mouseToTarget.z *= s;
          } else {
            mouseToTarget.x = winX * wantHoriz;
            mouseToTarget.z = winZ * wantHoriz;
          }
        }
        mouseTargetPos.copy(sim.hands).addScaledVector(mouseToTarget, radius);
        const minTargetY = getTerrainHeight(mouseTargetPos.x, mouseTargetPos.z) + 1.2;
        if (mouseTargetPos.y < minTargetY) {
          mouseTargetPos.y = minTargetY;
          mouseToTarget.subVectors(mouseTargetPos, sim.hands).normalize();
          mouseTargetPos.copy(sim.hands).addScaledVector(mouseToTarget, radius);
        }
        mouseRVec.subVectors(sim.kitePos, sim.hands);
        const rLen = mouseRVec.length();
        if (rLen > 0.1) {
          mouseRVec.divideScalar(rLen);
        } else {
          mouseRVec.set(0, 0, -1);
        }
        mouseERight.crossVectors(mouseRVec, mouseWorldUp);
        if (mouseERight.lengthSq() < 25e-4) {
          mouseERight.copy(mouseLastValidRight);
        } else {
          mouseERight.normalize();
          mouseLastValidRight.copy(mouseERight);
        }
        mouseEUp.crossVectors(mouseERight, mouseRVec).normalize();
        mouseToTarget.subVectors(mouseTargetPos, sim.kitePos);
        const tx = mouseToTarget.dot(mouseERight);
        const ty = mouseToTarget.dot(mouseEUp);
        const dist3D = Math.hypot(tx, ty);
        const innerR = radius * (0.024 + sim.settings.deadzone * 0.1);
        const outerR = radius * 0.115;
        const u = THREE4.MathUtils.clamp((dist3D - innerR) / Math.max(0.4, outerR - innerR), 0, 1);
        const distGain = u * u * (3 - 2 * u);
        let targetMouseSteer = 0;
        if (distGain > 1e-3) {
          const desiredPsi = Math.atan2(tx, ty);
          let angleErr = desiredPsi - sim.headingPsi;
          while (angleErr > Math.PI) angleErr -= Math.PI * 2;
          while (angleErr < -Math.PI) angleErr += Math.PI * 2;
          if (Math.abs(angleErr) > 2.65) {
            angleErr = mouseTurnSign * Math.abs(angleErr);
          } else if (Math.abs(angleErr) > 0.22 && Math.abs(angleErr) < 2.2) {
            mouseTurnSign = angleErr >= 0 ? 1 : -1;
          }
          const kp = mouseLeftHeld ? 1.92 : 1.68;
          const kd = 0.1;
          targetMouseSteer = THREE4.MathUtils.clamp((angleErr * kp - smoothedHeadingRate * kd) * distGain, -1, 1);
        }
        smoothedMouseSteer = THREE4.MathUtils.lerp(
          smoothedMouseSteer,
          targetMouseSteer,
          1 - Math.exp(-22 * dtStep)
        );
        steer = THREE4.MathUtils.clamp(steer + smoothedMouseSteer, -1, 1);
        if (smoothedMouseSteer < 0) leftHandlePull = Math.max(leftHandlePull, -smoothedMouseSteer);
        if (smoothedMouseSteer > 0) rightHandlePull = Math.max(rightHandlePull, smoothedMouseSteer);
      } else {
        smoothedMouseSteer = THREE4.MathUtils.lerp(smoothedMouseSteer, 0, 1 - Math.exp(-14 * dtStep));
      }
      if (mouseRightHeld || mouseSnapStallTimer > 0 || mousePopLaunchTimer > 0) {
        pullFlare = true;
      }
    } else {
      if (keys.has("KeyA") || keys.has("ArrowLeft") || keys.has("A")) {
        steer -= 1;
        leftHandlePull = 1;
      }
      if (keys.has("KeyD") || keys.has("ArrowRight") || keys.has("D")) {
        steer += 1;
        rightHandlePull = 1;
      }
      if (keys.has("KeyW") || keys.has("ArrowUp") || keys.has("W")) moveForward += 1;
      if (keys.has("KeyS") || keys.has("ArrowDown") || keys.has("S")) moveForward -= 1;
      if (keys.has("KeyQ") || keys.has("Q")) moveStrafe -= 1;
      if (keys.has("KeyE") || keys.has("E")) moveStrafe += 1;
      if (keys.has("Space") || keys.has(" ")) pullFlare = true;
      if (keys.has("KeyF") || keys.has("F")) popSlack = true;
    }
    if (keys.has("ShiftLeft") || keys.has("ShiftRight") || keys.has("Shift")) sprint = true;
    if (keys.has("KeyT") || keys.has("T")) deployDrone = true;
    if (pointerDown && sim.settings.controlScheme !== "mouse") {
      steer = THREE4.MathUtils.clamp(steer + pointerSteer, -1, 1);
    }
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let activePad = null;
    for (const p of pads) {
      if (p && p.connected) {
        activePad = p;
        break;
      }
    }
    if (activePad) {
      if (!sim.gamepadConnected) {
        syncConnectedGamepad(true);
      }
      const dz = Math.max(0.04, sim.settings.deadzone);
      const scaleAxis = (raw) => {
        if (Math.abs(raw) <= dz) return 0;
        return Math.sign(raw) * ((Math.abs(raw) - dz) / Math.max(0.01, 1 - dz));
      };
      const lx = scaleAxis(activePad.axes[0] ?? 0);
      const ly = scaleAxis(-(activePad.axes[1] ?? 0));
      const rx = scaleAxis(activePad.axes[2] ?? 0);
      const ry = scaleAxis(-(activePad.axes[3] ?? 0));
      const btnPressed = (idx) => Boolean(activePad?.buttons[idx]?.pressed);
      const btnEdge = (idx) => btnPressed(idx) && !prevPadButtons[idx];
      const btnValue = (idx) => activePad?.buttons[idx]?.value ?? (activePad?.buttons[idx]?.pressed ? 1 : 0);
      if (Math.abs(lx) > 0) {
        steer = THREE4.MathUtils.clamp(steer + lx, -1, 1);
        if (lx < 0) leftHandlePull = Math.max(leftHandlePull, -lx);
        if (lx > 0) rightHandlePull = Math.max(rightHandlePull, lx);
      }
      if (Math.abs(ly) > 0) {
        const pitchSign = sim.settings.invertPitch ? -1 : 1;
        bridlePitchDelta = THREE4.MathUtils.clamp(bridlePitchDelta + ly * pitchSign, -1, 1);
      }
      moveStrafe = THREE4.MathUtils.clamp(moveStrafe + rx, -1, 1);
      moveForward = THREE4.MathUtils.clamp(moveForward + ry, -1, 1);
      if (btnPressed(11) || btnPressed(10)) sprint = true;
      const rawL2 = btnValue(6);
      const rawR2 = btnValue(7);
      const l2 = rawL2 > 0.05 ? Math.pow((rawL2 - 0.05) / 0.95, 1.25) : 0;
      const r2 = rawR2 > 0.05 ? Math.pow((rawR2 - 0.05) / 0.95, 1.25) : 0;
      if (l2 > 0.01 || r2 > 0.01) {
        leftHandlePull = Math.max(leftHandlePull, l2);
        rightHandlePull = Math.max(rightHandlePull, r2);
        if (l2 > 0.55 && r2 > 0.55) {
          pullFlare = true;
          steer = THREE4.MathUtils.clamp(steer + (r2 - l2) * 0.5, -1, 1);
        } else {
          steer = THREE4.MathUtils.clamp(steer + (r2 - l2), -1, 1);
        }
      }
      if (btnPressed(12)) bridlePitchDelta = Math.min(1, bridlePitchDelta + 0.75);
      if (btnPressed(13)) bridlePitchDelta = Math.max(-1, bridlePitchDelta - 0.75);
      if (btnEdge(4)) {
        audio.unlock();
        if (sim.screen === "playing" && (sim.kiteStatus === "landed" || sim.kiteStatus === "crashed")) {
          audio.playClick();
          sim.triggerQuickLaunch();
        } else {
          popSlack = true;
          padPopLaunchTimer = 0.22;
        }
      } else if (btnPressed(4)) {
        popSlack = true;
      }
      if (btnEdge(5)) {
        audio.unlock();
        deployDrone = true;
      }
      if (btnEdge(0)) {
        audio.unlock();
        if (sim.screen !== "playing") {
          if (sim.gameMode === "progressive" && sim.screen === "gameover") {
            if (sim.progressiveStatus === "stage_complete") {
              const nextIdx = Math.min(PROGRESSIVE_STAGES.length - 1, sim.progressiveStageIndex + 1);
              sim.launchProgressive(nextIdx, sim.lineWeight, sim.lineLengthId);
              hud.setGameMode("progressive", nextIdx, sim.progressiveHighestUnlocked, sim.progressiveTourCompleted);
            } else if (sim.progressiveStatus === "tour_complete") {
              sim.launchProgressive(0, sim.lineWeight, sim.lineLengthId);
              hud.setGameMode("progressive", 0, sim.progressiveHighestUnlocked, sim.progressiveTourCompleted);
            } else {
              sim.launchProgressive(sim.progressiveStageIndex, sim.lineWeight, sim.lineLengthId);
            }
          } else {
            sim.launch(sim.lineWeight, sim.lineLengthId, sim.levelId);
          }
          world.syncLevelVisuals(sim.levelId);
          updateTouchGamepad(true, false, sim.settings.controlScheme);
        } else if (!hud.isSettingsOpen() && quickTrick === "none") {
          const inTurtle = sim.turtleState === "active";
          quickTrick = inTurtle ? "lazy-susan" : steer > 0.15 ? "axel-right" : "axel-left";
        }
      }
      if (sim.screen === "playing" && !hud.isSettingsOpen()) {
        if (btnEdge(1)) {
          audio.unlock();
          padSnapStallTimer = 0.42;
        }
        if (btnPressed(1) || padSnapStallTimer > 0 || padPopLaunchTimer > 0) {
          pullFlare = true;
        }
        if (btnEdge(2) && quickTrick === "none") {
          audio.unlock();
          quickTrick = "fade";
        }
        if (btnEdge(3) && quickTrick === "none") {
          audio.unlock();
          quickTrick = "turtle";
        }
        if ((btnEdge(14) || btnEdge(15)) && quickTrick === "none") {
          audio.unlock();
          quickTrick = "lazy-susan";
        }
      }
      if (btnEdge(9)) {
        audio.unlock();
        audio.playClick();
        hud.toggleSettings();
      }
      if (btnEdge(17) || btnEdge(8)) {
        audio.unlock();
        audio.playClick();
        sim.resetToCleanLaunch();
        updateTouchGamepad(true, false, sim.settings.controlScheme);
      }
      prevPadButtons = activePad.buttons.map((b) => Boolean(b?.pressed));
      if (sim.screen === "playing" && sim.tensionRatio > 0.72) {
        const intensity = THREE4.MathUtils.clamp((sim.tensionRatio - 0.72) / 0.28, 0, 1);
        pulseGamepadHaptic(intensity * 0.35, intensity * 0.22, 100);
      }
    } else if (sim.gamepadConnected) {
      syncConnectedGamepad(false);
      prevPadButtons = [];
    }
    if (walkBackBurstTimer > 0) walkBackBurstTimer = Math.max(0, walkBackBurstTimer - dtStep);
    const backSprintBurst = walkBackBurstTimer > 0 || walkBackSprintHeld && hasAnyWalkBackKeyHeld();
    if (backSprintBurst) {
      moveForward = -1;
      sprint = true;
    }
    sim.input.steer = forcedInput.steer ?? steer;
    sim.input.leftHandlePull = forcedInput.leftHandlePull ?? leftHandlePull;
    sim.input.rightHandlePull = forcedInput.rightHandlePull ?? rightHandlePull;
    sim.input.bridlePitchDelta = forcedInput.bridlePitchDelta ?? bridlePitchDelta;
    sim.input.moveForward = forcedInput.moveForward ?? moveForward;
    sim.input.moveStrafe = forcedInput.moveStrafe ?? moveStrafe;
    sim.input.sprint = forcedInput.sprint ?? sprint;
    sim.input.backSprintBurst = forcedInput.backSprintBurst ?? backSprintBurst;
    sim.input.pullFlare = forcedInput.pullFlare ?? pullFlare;
    sim.input.popSlack = forcedInput.popSlack ?? popSlack;
    sim.input.quickTrick = forcedInput.quickTrick ?? quickTrick;
    sim.input.deployDrone = forcedInput.deployDrone ?? deployDrone;
  };
  let lastDroneNeeded = false;
  let lastScreen = sim.screen;
  let lastControlScheme = sim.settings.controlScheme;
  const gameHandle = {
    state: {
      screen: sim.screen,
      gameMode: sim.gameMode,
      levelId: sim.levelId,
      controlScheme: sim.settings.controlScheme,
      progressiveStageIndex: sim.progressiveStageIndex,
      progressiveStatus: sim.progressiveStatus,
      score: 0,
      lives: 1,
      player: {
        x: sim.kitePos.x,
        y: sim.kitePos.y,
        z: sim.kitePos.z,
        pilotX: sim.pilotPos.x,
        pilotY: sim.pilotPos.y,
        pilotZ: sim.pilotPos.z,
        pilotSpeed: 0,
        pilotMotionLabel: sim.pilotMotionLabel,
        airspeed: sim.airspeed,
        airspeedKts: sim.airspeed * 1.943844,
        sinkRateMs: sim.sinkRateMs,
        tensionN: sim.tensionN,
        leftTensionN: sim.leftTensionN,
        rightTensionN: sim.rightTensionN,
        tensionRatio: sim.tensionRatio,
        effectiveMaxTensionN: sim.effectiveMaxTensionN,
        bridlePitchDeg: sim.bridlePitchDeg,
        aoaDeg: sim.aoaDeg,
        lineLengthId: sim.lineLengthId,
        lineLengthM: sim.lineLengthM,
        actualDistM: sim.actualDistM,
        wrapCount: sim.wrapCount,
        lineSnagged: sim.lineSnagged,
        leftLineSnagged: sim.leftSnag.active,
        rightLineSnagged: sim.rightSnag.active,
        snagSeverity: "none",
        snagFreeLengthM: sim.lineLengthM,
        snagWrapDeg: 0,
        windZone: sim.windZone,
        windowAngleDeg: sim.windowAngleDeg,
        slackAmount: sim.slackAmount,
        landingReady: sim.landingReady,
        kiteStatus: sim.kiteStatus,
        crashAttitude: sim.crashAttitude,
        lineWeight: sim.lineWeight,
        leftLineHealth: sim.leftLineHealth,
        rightLineHealth: sim.rightLineHealth,
        sparHealth: sim.sparHealth,
        kiteCondition: 1,
        axelState: sim.axelState,
        turtleState: sim.turtleState,
        pitchTipRad: sim.pitchTipRad,
        flatSpinVel: 0
      },
      telemetry: sim.getTelemetry()
    },
    sim(seconds) {
      const steps = Math.max(1, Math.round(seconds * 60));
      const dt = 1 / 60;
      for (let i = 0; i < steps; i++) {
        gatherInput();
        sim.step(dt);
      }
      world.update(dt);
      syncWindowState();
    },
    pause() {
      paused = true;
    },
    resume() {
      paused = false;
    },
    launch(weight, lengthId, levelId) {
      const targetWeight = weight ?? sim.lineWeight;
      const targetLength = lengthId ?? sim.lineLengthId;
      const targetLevel = levelId ?? sim.levelId;
      hud.setSelectedLine(targetWeight);
      hud.setSelectedLength(targetLength);
      hud.setSelectedLevel(targetLevel);
      hud.setSettingsOpen(false);
      sim.launch(targetWeight, targetLength, targetLevel);
      world.syncLevelVisuals(sim.levelId);
      updateTouchGamepad(true, false, sim.settings.controlScheme);
      syncWindowState();
    },
    launchProgressive(stageIndex, weight, lengthId) {
      const idx = stageIndex ?? sim.progressiveStageIndex;
      const targetWeight = weight ?? sim.lineWeight;
      const targetLength = lengthId ?? sim.lineLengthId;
      hud.setSelectedLine(targetWeight);
      hud.setSelectedLength(targetLength);
      hud.setSettingsOpen(false);
      sim.launchProgressive(idx, targetWeight, targetLength);
      hud.setGameMode("progressive", sim.progressiveStageIndex, sim.progressiveHighestUnlocked, sim.progressiveTourCompleted);
      world.syncLevelVisuals(sim.levelId);
      updateTouchGamepad(true, false, sim.settings.controlScheme);
      syncWindowState();
    },
    setGameMode(mode, stageIndex) {
      sim.setGameMode(mode, stageIndex);
      hud.setGameMode(mode, sim.progressiveStageIndex, sim.progressiveHighestUnlocked, sim.progressiveTourCompleted);
      world.syncLevelVisuals(sim.levelId);
      syncWindowState();
    },
    setLevel(levelId) {
      hud.setSelectedLevel(levelId);
      sim.setLevel(levelId);
      world.syncLevelVisuals(levelId);
      syncWindowState();
    },
    setControlScheme(scheme) {
      sim.settings.controlScheme = scheme;
      hud.setControlScheme(scheme);
      updateTouchGamepad(sim.screen === "playing" && !hud.isSettingsOpen(), false, scheme);
      syncWindowState();
    },
    resetCleanLaunch() {
      hud.setSettingsOpen(false);
      sim.resetToCleanLaunch();
      updateTouchGamepad(true, false, sim.settings.controlScheme);
      syncWindowState();
    },
    setInput(partial) {
      Object.assign(forcedInput, partial);
    },
    setLineSet(weight, lengthId) {
      hud.setSelectedLine(weight);
      hud.setSelectedLength(lengthId);
      sim.setLineSet(weight, lengthId);
      syncWindowState();
    },
    setWrapsTest(turns) {
      sim.setWrapsTest(turns);
      syncWindowState();
    },
    triggerAxelTest(dir = 1) {
      sim.triggerAxelTest(dir);
      syncWindowState();
    },
    triggerTurtleTest() {
      sim.triggerTurtleTest();
      syncWindowState();
    },
    spawnGoldenBirdTest() {
      sim.spawnGoldenBirdTest();
      syncWindowState();
    },
    inflictLineWearTest(amount) {
      sim.inflictLineWearTest(amount);
      syncWindowState();
    },
    triggerTangleTest() {
      sim.setTangleTest();
      syncWindowState();
    },
    triggerSnapTest() {
      sim.triggerSnapTest();
      syncWindowState();
    },
    deployDrone() {
      sim.deployRescueDrone();
      syncWindowState();
    }
  };
  const syncWindowState = () => {
    const tel = sim.getTelemetry();
    tel.muted = audio.isMuted();
    gameHandle.state.screen = tel.screen;
    gameHandle.state.gameMode = tel.gameMode;
    gameHandle.state.levelId = tel.levelId;
    gameHandle.state.controlScheme = tel.controlScheme;
    gameHandle.state.progressiveStageIndex = tel.progressiveStageIndex;
    gameHandle.state.progressiveStatus = tel.progressiveStatus;
    gameHandle.state.score = tel.score;
    gameHandle.state.lives = tel.kiteStatus === "snapped" ? 0 : 1;
    gameHandle.state.player.x = tel.kitePos[0];
    gameHandle.state.player.y = tel.kitePos[1];
    gameHandle.state.player.z = tel.kitePos[2];
    gameHandle.state.player.pilotX = tel.pilotPos[0];
    gameHandle.state.player.pilotY = tel.pilotPos[1];
    gameHandle.state.player.pilotZ = tel.pilotPos[2];
    gameHandle.state.player.pilotSpeed = tel.pilotSpeed;
    gameHandle.state.player.pilotMotionLabel = tel.pilotMotionLabel;
    gameHandle.state.player.airspeed = tel.airspeed;
    gameHandle.state.player.airspeedKts = tel.airspeedKts;
    gameHandle.state.player.sinkRateMs = tel.sinkRateMs;
    gameHandle.state.player.tensionN = tel.tensionN;
    gameHandle.state.player.leftTensionN = tel.leftTensionN;
    gameHandle.state.player.rightTensionN = tel.rightTensionN;
    gameHandle.state.player.tensionRatio = tel.tensionRatio;
    gameHandle.state.player.effectiveMaxTensionN = tel.effectiveMaxTensionN;
    gameHandle.state.player.bridlePitchDeg = tel.bridlePitchDeg;
    gameHandle.state.player.aoaDeg = tel.aoaDeg;
    gameHandle.state.player.lineLengthId = tel.lineLengthId;
    gameHandle.state.player.lineLengthM = tel.lineLengthM;
    gameHandle.state.player.actualDistM = tel.actualDistM;
    gameHandle.state.player.wrapCount = tel.wrapCount;
    gameHandle.state.player.lineSnagged = tel.lineSnagged;
    gameHandle.state.player.leftLineSnagged = tel.leftLineSnagged;
    gameHandle.state.player.rightLineSnagged = tel.rightLineSnagged;
    gameHandle.state.player.snagSeverity = tel.snagSeverity;
    gameHandle.state.player.snagFreeLengthM = tel.snagFreeLengthM;
    gameHandle.state.player.snagWrapDeg = tel.snagWrapDeg;
    gameHandle.state.player.windZone = tel.windZone;
    gameHandle.state.player.windowAngleDeg = tel.windowAngleDeg;
    gameHandle.state.player.slackAmount = tel.slackAmount;
    gameHandle.state.player.landingReady = tel.landingReady;
    gameHandle.state.player.kiteStatus = tel.kiteStatus;
    gameHandle.state.player.crashAttitude = tel.crashAttitude;
    gameHandle.state.player.lineWeight = tel.lineWeight;
    gameHandle.state.player.leftLineHealth = tel.leftLineHealth;
    gameHandle.state.player.rightLineHealth = tel.rightLineHealth;
    gameHandle.state.player.sparHealth = tel.sparHealth;
    gameHandle.state.player.kiteCondition = tel.kiteCondition;
    gameHandle.state.player.axelState = tel.axelState;
    gameHandle.state.player.turtleState = tel.turtleState;
    gameHandle.state.player.pitchTipRad = tel.pitchTipRad;
    gameHandle.state.player.flatSpinVel = tel.flatSpinVel;
    gameHandle.state.telemetry = tel;
  };
  window.game = gameHandle;
  const timer = new THREE4.Timer();
  let accumulator = 0;
  const FIXED_DT = 1 / 60;
  const frame = (now) => {
    requestAnimationFrame(frame);
    timer.update(now);
    const dt = Math.min(0.05, timer.getDelta());
    if (!paused) {
      gatherInput(dt);
      accumulator += dt;
      while (accumulator >= FIXED_DT) {
        sim.step(FIXED_DT);
        accumulator -= FIXED_DT;
      }
      world.update(dt);
    } else {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      let activePad = null;
      for (const p of pads) {
        if (p && p.connected) {
          activePad = p;
          break;
        }
      }
      if (activePad) {
        const optPressed = Boolean(activePad.buttons[9]?.pressed);
        if (optPressed && !prevPadButtons[9]) {
          audio.unlock();
          audio.playClick();
          if (hud.isSettingsOpen()) {
            hud.setSettingsOpen(false);
          } else if (hud.isPauseOpen()) {
            hud.setPauseOpen(false);
          } else if (hud.isProfileOpen()) {
            hud.setProfileOpen(false);
          } else if (sim.screen === "playing") {
            hud.setPauseOpen(true);
          }
        }
        prevPadButtons = activePad.buttons.map((b) => Boolean(b?.pressed));
      }
    }
    const isMouseFlightActive = sim.settings.controlScheme === "mouse" && sim.screen === "playing" && !hud.isAnyModalOpen();
    canvas.classList.toggle("mouse-flight-active", isMouseFlightActive);
    if (reticlePulseTimer > 0) reticlePulseTimer = Math.max(0, reticlePulseTimer - dt);
    if (mouseReticle) {
      const showReticle = isMouseFlightActive && mouseActive;
      mouseReticle.classList.toggle("visible", showReticle);
      mouseReticle.classList.toggle("trick-pulse", reticlePulseTimer > 0);
      mouseReticle.classList.toggle("holding", showReticle && mouseLeftHeld);
      if (showReticle) {
        const scale = reticlePulseTimer > 0 ? 1.28 : mouseLeftHeld ? 0.9 : 1;
        mouseReticle.style.transform = `translate3d(${mouseClientX}px, ${mouseClientY}px, 0) scale(${scale})`;
      }
    }
    const tel = sim.getTelemetry();
    tel.muted = audio.isMuted();
    hud.update(tel, dt);
    syncWindowState();
    const needsDrone = tel.kiteStatus === "tangled" || tel.kiteStatus === "crashed" || tel.kiteStatus === "snapped" || tel.lineSnagged && tel.snagSeverity === "deep";
    if (tel.screen !== lastScreen || needsDrone !== lastDroneNeeded || tel.controlScheme !== lastControlScheme) {
      updateTouchGamepad(tel.screen === "playing" && !hud.isSettingsOpen(), needsDrone, tel.controlScheme);
      lastScreen = tel.screen;
      lastDroneNeeded = needsDrone;
      lastControlScheme = tel.controlScheme;
    }
    audio.updateContinuous({
      playing: tel.screen === "playing" && !paused,
      windSpeed: tel.windSpeed,
      airspeed: tel.airspeed,
      tensionRatio: tel.tensionRatio,
      stalled: tel.kiteStatus === "stalled",
      tearTotal: tel.leftTear + tel.rightTear,
      droneActive: sim.droneActive,
      wrapCount: tel.wrapCount,
      levelId: tel.levelId,
      musicTrackActive: music.isTrackActive()
    });
    world.render();
  };
  syncWindowState();
  requestAnimationFrame(frame);
}
void bootstrap();
/*! Bundled license information:

howler/dist/howler.js:
  (*!
   *  howler.js v2.2.4
   *  howlerjs.com
   *
   *  (c) 2013-2020, James Simpson of GoldFire Studios
   *  goldfirestudios.com
   *
   *  MIT License
   *)
  (*!
   *  Spatial Plugin - Adds support for stereo and 3D audio where Web Audio is supported.
   *  
   *  howler.js v2.2.4
   *  howlerjs.com
   *
   *  (c) 2013-2020, James Simpson of GoldFire Studios
   *  goldfirestudios.com
   *
   *  MIT License
   *)
*/
