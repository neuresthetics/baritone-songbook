export const DEFAULT_STYLE = {
  title: { family: 'Verdana', size: 36, color: '#000000' },
  lyrics: { family: 'Verdana', size: 12, color: '#000000' },
  chords: { family: 'Verdana', size: 12, color: '#cc0000', bold: true, brackets: true, place: 'inline' },
};
const B = '__________';
const row = (...c) => c.map((x) => '[' + x + ']' + B).join(' ');
const verse = [row('G', 'C', 'G'), row('C', 'D', 'G', 'D'), row('G', 'C', 'G'), row('C', 'D', 'Em', 'D')];
const chorus = [row('C', 'D', 'Bm'), row('C', 'D'), row('C', 'D', 'Bm'), row('C', 'D', 'G')];
export const THE_DANCE = {
  id: 'the-dance', title: 'The Dance', artist: 'Garth Brooks', credit: 'Tony Arata', key: 'G', tuning: 'DGBE',
  tabs: {}, style: DEFAULT_STYLE, updatedAt: 0,
  body: [
    'Intro:', '[G] [C] [G] [C]', '[G] [D] [C] [G]', '',
    'Verse 1:', ...verse, '', 'Chorus:', ...chorus, '',
    'Instrumental:', '[G] [C] [G] [C] [G] [D] [C] [G]', '',
    'Verse 2:', ...verse, '', 'Chorus:', ...chorus, '',
    'Tag:', row('C', 'D', 'Bm'), row('C', 'D', 'G'), '',
    'Outro:', '[Em] [C] [D] [Dsus4] [D] [G]',
  ].join('\n'),
};

// Words: John Newton, 1779 (last verse added later, traditional). Tune: New Britain. Public domain.
// intro: the opening melody, one entry per 3/4 bar, as [MIDI note, length in eighths].
export const AMAZING_GRACE = {
  id: 'amazing-grace', title: 'Amazing Grace', artist: 'Traditional', credit: 'John Newton', key: 'G', tuning: 'DGBE',
  tabs: {}, style: DEFAULT_STYLE, updatedAt: 0,
  intro: [
    { notes: [[50, 2]] },
    { chord: 'G', notes: [[55, 4], [59, 1], [55, 1]] }, { chord: 'G7', notes: [[59, 4], [57, 2]] },
    { chord: 'C', notes: [[55, 4], [52, 2]] }, { chord: 'G', notes: [[50, 4], [50, 2]] },
    { chord: 'G', notes: [[55, 4], [59, 1], [55, 1]] }, { chord: 'Em', notes: [[59, 4], [57, 2]] }, { chord: 'D', notes: [[62, 6]] },
  ],
  body: [
    'Verse 1:',
    'A[G]mazing [G7]grace, how [C]sweet the [G]sound',
    'That [G]saved a [Em]wretch like [D]me! [D7]',
    'I [G]once was [G7]lost, but [C]now am [G]found,',
    'Was [Em]blind, but [D7]now I [G]see.', '',
    'Verse 2:',
    "'Twas [G]grace that [G7]taught my [C]heart to [G]fear,",
    'And [G]grace my [Em]fears re[D]lieved; [D7]',
    'How [G]precious [G7]did that [C]grace ap[G]pear',
    'The [Em]hour I [D7]first be[G]lieved!', '',
    'Verse 3:',
    'Through [G]many [G7]dangers, [C]toils, and [G]snares,',
    'I [G]have al[Em]ready [D]come; [D7]',
    "'Tis [G]grace hath [G7]brought me [C]safe thus [G]far,",
    'And [Em]grace will [D7]lead me [G]home.', '',
    'Verse 4:',
    "When [G]we've been [G7]there ten [C]thousand [G]years,",
    'Bright [G]shining [Em]as the [D]sun, [D7]',
    "We've [G]no less [G7]days to [C]sing God's [G]praise",
    "Than [Em]when we'd [D7]first be[G]gun.",
  ].join('\n'),
};
export const STARTERS = [THE_DANCE, AMAZING_GRACE];
