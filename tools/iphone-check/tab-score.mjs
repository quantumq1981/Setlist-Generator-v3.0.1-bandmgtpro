// Eight bars of G, C and D on a guitar in standard tuning: step, alter, octave, string (1 = high e), fret.
const SHAPES = {
  G: [['G', 0, 2, 6, 3], ['B', 0, 2, 5, 2], ['D', 0, 3, 4, 0], ['G', 0, 3, 3, 0]],
  C: [['C', 0, 3, 5, 3], ['E', 0, 3, 4, 2], ['G', 0, 3, 3, 0], ['C', 0, 4, 2, 1]],
  D: [['D', 0, 3, 4, 0], ['A', 0, 3, 3, 2], ['D', 0, 4, 2, 3], ['F', 1, 4, 1, 2]],
};
const TUNING = [['E', 2], ['A', 2], ['D', 3], ['G', 3], ['B', 3], ['E', 4]].map(([s, o], i) => `<staff-tuning line="${i + 1}"><tuning-step>${s}</tuning-step><tuning-octave>${o}</tuning-octave></staff-tuning>`).join('');
export const SCORE = `<?xml version="1.0"?><score-partwise version="3.1"><work><work-title>Mustang Sally</work-title></work><part-list><score-part id="P1"><part-name>Guitar</part-name></score-part></part-list><part id="P1">${
  ['G', 'C', 'G', 'D', 'G', 'C', 'D', 'G'].map((name, i) => `<measure number="${i + 1}">${i ? '' : `<attributes><divisions>1</divisions><key><fifths>1</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>TAB</sign><line>5</line></clef><staff-details><staff-lines>6</staff-lines>${TUNING}</staff-details></attributes><direction><sound tempo="104"/></direction>`}${
    SHAPES[name].map(([s, alter, o, string, fret], k) => `<note>${k ? '<chord/>' : ''}<pitch><step>${s}</step>${alter ? `<alter>${alter}</alter>` : ''}<octave>${o}</octave></pitch><duration>4</duration><type>whole</type><notations><technical><string>${string}</string><fret>${fret}</fret></technical></notations></note>`).join('')}</measure>`).join('')}</part></score-partwise>`;
