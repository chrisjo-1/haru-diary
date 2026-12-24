// 말로 쓰기 보조: 휴대폰 브라우저의 음성 인식은 말을 잠깐 멈추면 스스로 끝난다.
// 사용자가 멈춤을 누를 때까지(최대 10분) 한 문장씩 다시 듣도록 감싼다.
// 한 번에 한 문장만 듣게 해서 안드로이드에서 같은 말이 반복 입력되는 문제도 막는다.
(function () {
  var Base = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Base || Base.__keepalive) return;
  var LIMIT = 10 * 60 * 1000;
  var QUIET = { "no-speech": 1, aborted: 1, network: 1 };

  function Keep() {
    this.lang = "";
    this.continuous = false;
    this.interimResults = false;
    this.onresult = null;
    this.onerror = null;
    this.onend = null;
    this._want = false;
    this._r = null;
  }
  Keep.__keepalive = true;
  Keep.prototype.start = function () {
    this._want = true;
    this._since = Date.now();
    this._spawn();
  };
  Keep.prototype._spawn = function () {
    var self = this;
    var r = new Base();
    r.lang = self.lang;
    r.continuous = false;
    r.interimResults = self.interimResults;
    r.onresult = function (e) { if (self.onresult) self.onresult(e); };
    r.onerror = function (e) {
      if (QUIET[e.error]) return;
      self._want = false;
      if (self.onerror) self.onerror(e);
    };
    r.onend = function () {
      self._r = null;
      if (self._want && Date.now() - self._since < LIMIT) {
        setTimeout(function () {
          if (!self._want) return self._finish();
          try { self._spawn(); } catch (err) { self._finish(); }
        }, 120);
        return;
      }
      self._finish();
    };
    self._r = r;
    r.start();
  };
  Keep.prototype._finish = function () {
    this._want = false;
    if (this.onend) this.onend();
  };
  Keep.prototype.stop = function () {
    this._want = false;
    if (this._r) this._r.stop(); else this._finish();
  };
  Keep.prototype.abort = Keep.prototype.stop;

  window.SpeechRecognition = Keep;
  window.webkitSpeechRecognition = Keep;
})();
