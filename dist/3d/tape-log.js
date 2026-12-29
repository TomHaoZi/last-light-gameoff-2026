// Optional witnesses to the same minute. Never inventory items or ending gates.
export const tapes = new Map([
  ['Steam recorder', { number:'01', code:'B2', title:['Pressure return','回压管线'], start:64800-6,
    cues:[[1.2,'evacuate'],[5.6,'lunch']] }],
  ['Switchboard', { number:'02', code:'F4', title:['Crossed calls','两路来电'], start:64800-10,
    cues:[[1,'calling'],[4.6,'trapped']] }],
  ['Screening', { number:'03', code:'F3M', title:['West fire door','西侧防火门'], start:64800-3,
    cues:[[3,'film-keep-open'],[6,'film-window']] }]
]);
