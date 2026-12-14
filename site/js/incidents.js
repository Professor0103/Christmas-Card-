/*
  Rambo's scripted interruptions. Reading a configured day for the first time arms its
  incident; the next move away from that day (next, previous or close) consumes it.
  Pending incidents live only in memory, so a reload never replays one.
*/
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HyraxIncidents = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function createScheduler(gift) {
    var pending = null;

    return {
      onReveal: function (day, newly, state) {
        if (!newly) return;
        pending = null;
        for (var i = 0; i < gift.incidents.length; i++) {
          var inc = gift.incidents[i];
          if (inc.afterDay === day && state.seenIncidents.indexOf(inc.id) === -1) {
            pending = { incident: inc, day: day };
            return;
          }
        }
      },
      consume: function (fromDay, state) {
        if (!pending || pending.day !== fromDay) return null;
        var inc = pending.incident;
        pending = null;
        return state.seenIncidents.indexOf(inc.id) === -1 ? inc : null;
      },
      clear: function () { pending = null; },
      pendingFor: function () { return pending ? pending.day : null; },
    };
  }

  return { createScheduler: createScheduler };
});
