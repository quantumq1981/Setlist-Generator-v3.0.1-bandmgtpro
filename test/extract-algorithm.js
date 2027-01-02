'use strict';
/*
 * extract-algorithm.js — the test harness's bridge into the single-file app.
 *
 * The app's source is one big index.src.html with a `type="text/babel"` script (index.html
 * is generated from it by `npm run build`) and no
 * build step, so the pure setlist-algorithm functions can't be `require()`d
 * directly. Rather than duplicate them (which would rot), this module lifts the
 * exact source of a whitelisted set of top-level declarations out of index.html
 * and evaluates them in a Node sandbox, then hands the live functions to the
 * tests. If a function's source changes in index.html, the tests exercise the new
 * source automatically — there is nothing to keep in sync.
 *
 * Two extraction primitives:
 *   - extractDecl(name): a `function NAME(...) {...}` or `const NAME = ...;`
 *     lifted with a comment/string/template/regex-aware brace or semicolon scan.
 *   - extractRange(startNeedle, endNeedle): a literal contiguous slice, used for
 *     the data maps (GENRE_PARAMS / ENERGY_MAP) that are populated by `for` loops
 *     immediately after their declaration.
 */
const fs = require('fs');
const path = require('path');

const INDEX_HTML = path.join(__dirname, '..', 'index.src.html'); // the source, not the compiled index.html
const src = fs.readFileSync(INDEX_HTML, 'utf8');

// --- Tokenizer-aware end finder -------------------------------------------------
// Walks characters from `start`, skipping line/block comments, single/double
// strings, template literals (treated opaque between backticks), and regex
// literals (detected via the preceding significant char). Tracks ()[]{ } depth.
// mode 'brace': returns index just past the matching close of the first '{'.
// mode 'semi' : returns index just past the first ';' seen at depth 0.
function findEnd(source, start, mode) {
  let i = start;
  let depth = 0;
  let seenBrace = false;
  let prevSig = ''; // previous significant (non-space/comment) char, for regex detection
  const n = source.length;

  const isRegexPrev = (c) => c === '' || '(,=:[!&|?{};'.includes(c) || c === '\n';

  while (i < n) {
    const c = source[i];
    const c2 = source[i + 1];

    // Comments
    if (c === '/' && c2 === '/') { i += 2; while (i < n && source[i] !== '\n') i++; continue; }
    if (c === '/' && c2 === '*') { i += 2; while (i < n && !(source[i] === '*' && source[i + 1] === '/')) i++; i += 2; continue; }

    // Strings
    if (c === '"' || c === "'") {
      const q = c; i++;
      while (i < n) { if (source[i] === '\\') { i += 2; continue; } if (source[i] === q) { i++; break; } i++; }
      prevSig = q; continue;
    }
    // Template literal (opaque between backticks; no nested ${} handling needed here)
    if (c === '`') {
      i++;
      while (i < n) { if (source[i] === '\\') { i += 2; continue; } if (source[i] === '`') { i++; break; } i++; }
      prevSig = '`'; continue;
    }
    // Regex literal
    if (c === '/' && isRegexPrev(prevSig)) {
      i++; let inClass = false;
      while (i < n) {
        const rc = source[i];
        if (rc === '\\') { i += 2; continue; }
        if (rc === '[') inClass = true;
        else if (rc === ']') inClass = false;
        else if (rc === '/' && !inClass) { i++; break; }
        i++;
      }
      // skip flags
      while (i < n && /[a-z]/i.test(source[i])) i++;
      prevSig = '/'; continue;
    }

    if (c === '{' || c === '(' || c === '[') { depth++; if (c === '{') seenBrace = true; prevSig = c; i++; continue; }
    if (c === '}' || c === ')' || c === ']') {
      depth--; prevSig = c; i++;
      if (mode === 'brace' && seenBrace && depth === 0) return i;
      continue;
    }
    if (c === ';' && mode === 'semi' && depth === 0) return i + 1;

    if (!/\s/.test(c)) prevSig = c;
    i++;
  }
  throw new Error('findEnd: unterminated declaration from index ' + start);
}

function extractDecl(name) {
  const fnIdx = src.search(new RegExp('\\bfunction\\s+' + name + '\\s*\\('));
  if (fnIdx >= 0) {
    const braceStart = src.indexOf('{', fnIdx);
    const end = findEnd(src, braceStart, 'brace');
    return src.slice(fnIdx, end);
  }
  const constIdx = src.search(new RegExp('\\bconst\\s+' + name + '\\b'));
  if (constIdx >= 0) {
    const end = findEnd(src, constIdx, 'semi');
    return src.slice(constIdx, end);
  }
  throw new Error('extractDecl: symbol not found: ' + name);
}

function extractRange(startNeedle, endNeedle) {
  const a = src.indexOf(startNeedle);
  if (a < 0) throw new Error('extractRange: start not found: ' + startNeedle);
  const b = src.indexOf(endNeedle, a);
  if (b < 0) throw new Error('extractRange: end not found: ' + endNeedle);
  return src.slice(a, b + endNeedle.length);
}

// --- Assemble the sandbox source in dependency order ----------------------------
const pieces = [];

// Plain constants.
for (const c of [
  'DEFAULT_DURATION_MINUTES', 'MAX_GUARD',
  'DURATION_TOLERANCE_POSITIVE', 'DURATION_TOLERANCE_NEGATIVE',
  'DEFAULT_PASSES', 'TONAL_SWAP_THRESHOLD',
  // Circle-of-fifths lookup tables backing the tonal helpers.
  'CIRCLE_OF_FIFTHS', 'SHARP_TO_FLAT', 'CANONICAL_SET', 'DISPLAY_OVERRIDES',
]) pieces.push(extractDecl(c));

// Genre data + the loops that derive GENRE_PARAMS / ENERGY_MAP from it. The block
// runs from `const GENRE_DATABASE = [` through the ENERGY_MAP extend loop, which
// ends just before the "STYLE PICKER OPTIONS" section (JSX territory we skip).
pieces.push(extractRange('const GENRE_DATABASE = [', 'STYLE PICKER OPTIONS').replace(/\/\/ ─+ STYLE PICKER OPTIONS[\s\S]*$/, ''));

// Energy curve presets + arc shapes (skip the JSX StyleOptions/STYLE_GROUPS between).
pieces.push(extractDecl('ENERGY_CURVE_PRESETS'));
pieces.push(extractDecl('_clamp01'));
pieces.push(extractDecl('ENERGY_ARC_SHAPES'));
pieces.push(extractDecl('SET_STRUCTURE_TEMPLATES'));

// Gmail integration — pure message-building / reply-detection helpers (const arrow
// functions, so dependency order matters: b64 first).
for (const g of [
  'GMAIL_REPLY_CHECK_COOLDOWN_MS',
  'gmailB64Utf8', 'gmailBase64Url', 'gmailEncodeHeader', 'gmailBuildRfc2822',
  'GMAIL_REPLY_HEADERS', 'GMAIL_BOUNCE_LOCAL_RE', 'GMAIL_BOUNCE_SUBJECT_RE', 'GMAIL_AUTO_LOCAL_RE', 'GMAIL_AUTO_SUBJECT_RE',
  'gmailMessageKind', 'gmailClassifyThread',
  'gmailReplyCheckCandidates',
]) pieces.push(extractDecl(g));

// Arrangement-notes round-trip (footnote export/import). Consts before the functions
// that read them; parse/serializeArrangement + ARR_ROLES back the merge/normalize.
for (const c of ['ARR_ROLES', 'ARR_ROLE_LABELS', 'ARR_SECTIONS', 'ARR_SECTION_LABELS', 'ARR_FIELDS',
  'ARR_ROLE_IMPORT_HEADERS', 'ARR_SECTION_IMPORT_HEADERS', 'ARR_FIELD_IMPORT_HEADERS', 'ARR_FIELD_EXPORT_HEADERS',
  'ARR_LABEL_TO_ROLE', 'ARR_LABEL_TO_SECTION', 'PDF_TEXT_MAP', 'ARR_DATA_MARKER', 'ARR_DATA_RE',
  'ARR_TAG_INTRO_RE', 'ARR_TAG_OUTRO_RE', 'ARR_HARMONY_RE',
  'NOTATION_ROMAN_UPPER', 'NOTATION_ROMAN_LOWER', 'NOTATION_GLYPH_MAP', 'NOTATION_SUPERSCRIPTS',
  'NOTATION_CHAIN_RE']) {
  pieces.push(extractDecl(c));
}
for (const f of [
  'parseArrangement', 'serializeArrangement', 'hasArrangementData', 'getArrangementCue',
  'classifyArrLine', 'deriveArrangementSections',
  'repairNotationMojibake', 'repairRomanChain', 'sanitizeNotation',
  'buildStageSetlistModel', 'buildArrangementGuideModel',
  'pdfSafeText', 'pdfEncodeArrangementData', 'arrB64Decode', 'normalizeArrObj',
  'pdfDecodeArrangementData', 'matchArrRoleLabel', 'arrRowText', 'pdfParseArrangementNotesVisible',
  'pdfParseArrangementGuideVisible',
  'pdfParseArrangementNotes', 'pdfLooksLikeArrangementNotes',
  'arrTitleKey', 'arrNoteMatchesTitle', 'normalizeArtistKey', 'artistKeysMatch', 'bestNoteForSong',
  'arrApplyNoteToArrangement', 'mergeArrangementFillEmpty', 'ARR_DEDUPE_DROP_ROLES', 'ARR_AUTO_ROLE_TAGS', 'arrDupKey', 'dedupeArrangement',
  // Setlist → library round-trip (flatten sets to songs + reattach notes; CSV arr reassembly).
  'stripFootnoteNum', 'flattenSetlistSongs', 'csvArrangementFromRow',
  // BandHelper/stacked setlist PDF parser (X-position column assignment).
  'bhFieldOfHeader', 'bhDetectColumns', 'bhAssignRow', 'bhCleanDuration', 'bhCleanKey',
  'bhCleanVocalist', 'bhIsNoiseRow', 'bhStackedRowIsMeta', 'pdfParseBandHelperSets',
  // PDF.js input guard (PDF.js transfers + detaches the caller's buffer).
  'pdfDataCopy',
  // Built-in default master library + its seed/merge helpers.
  'DEFAULT_SONG_MINUTES', 'MASTER_LIBRARY', 'MASTER_LIBRARY_PREVIOUS', 'masterTitleKey', 'buildMasterLibrarySongs', 'mergeMasterLibrary',
  'WORKSHOP_PLAYLIST_DEFAULT_URL', 'WORKSHOP_PLAYLIST_QR_SRC', 'normalizePlaylistUrl', 'workshopPlaylistFor', 'MOVE_LATER_MS', 'moveNoticeDue',
]) pieces.push(extractDecl(f));
pieces.push(extractDecl('BH_SET_HEADER_RE'));
pieces.push(extractDecl('BH_KEY_CELL_RE'));
pieces.push(extractDecl('ARR_WORD_GAP_PT'));
pieces.push(extractDecl('guardCSVCell'));

// PDF export engines. The settings-panel constants must land before the layout
// helper that reads them; the two renderers take an injected jsPDF constructor, so a
// recording stub drives them without any dependency.
// Rehearsal-note structure + stage summary (§9aq) — constants before the functions.
const NOTE_FORMAT_SYMBOLS = [
  'NOTE_ROLE_LABELS_RE', 'NOTE_ROLE_SPLIT_RE', 'NOTE_BOLD_OPEN', 'noteCleanText', 'noteLooksLikeHeading',
  'noteSplitSentences', 'structureNoteText', 'formatNoteText', 'noteCueTags', 'NOTE_CHORD_RE', 'noteChordsIn',
  'NOTE_SPECIFIC_RE', 'NOTE_ACTION_RE', 'NOTE_GENERIC_RE', 'NOTE_FILLER_RE', 'noteLineScore', 'noteTokenSet',
  'noteTrim', 'noteShortHeading', 'condenseNoteText', 'GUIDE_NOTE_STYLES', 'guideNoteRuns',
];
for (const g of NOTE_FORMAT_SYMBOLS) pieces.push(extractDecl(g));

for (const g of ['PDF_PAGE_SIZES', 'PDF_MARGIN_PRESETS', 'PDF_FONT_FAMILIES', 'PDF_FONT_BASE',
  'DEFAULT_PDF_SETTINGS', 'PDF_DOC_KINDS', 'PDF_DOC_LABELS', 'PDF_PALETTE',
  'pdfBaseLayout', 'generateStageSetlistPDF', 'drawStageSummaryPage',
  'generateArrangementGuidePDF', 'pdfExportFilename']) pieces.push(extractDecl(g));

// Energy/tonal optimizer profiles — field list before the extract/apply helpers.
for (const g of ['ENERGY_PROFILE_FIELDS', 'extractEnergyProfile', 'applyEnergyProfile']) pieces.push(extractDecl(g));

// Contact enrichment + phone-first outreach helpers (CALL_OUTCOMES before its users).
for (const g of [
  'venueEmailBounced', 'applyVenuePatch', 'venueNeedsEmail', 'googleEmailSearchUrl', 'CALL_OUTCOMES', 'applyCallOutcome', 'buildCallScript',
]) pieces.push(extractDecl(g));

// Feedback-driven scoring (constants before the functions that use them).
for (const g of [
  'REPLY_STATUSES', 'MIN_LEARN_SAMPLE', 'venueOutcome', 'collectOutreachStats',
  'smoothedRate', 'typeScoreMultiplier', 'bestStatInsight',
]) pieces.push(extractDecl(g));

// EPK link infrastructure (VENUE_FORMATS + slug before the link builder, which
// consults both to decide between the ?act=&track= and legacy ?ref= schemes).
for (const g of ['VENUE_FORMATS', 'genTrackingToken', 'epkVenueSlug', 'SOLO_DUO_FORMATS', 'epkBaseForFormat', 'epkBaseForVenue', 'epkLinkForVenue']) pieces.push(extractDecl(g));

// Gig Prospector (OpenStreetMap discovery) + the outreach compliance footer.
for (const g of [
  'BLANK_VENUE', 'PROSPECT_AREAS', 'PROSPECT_KINDS', 'OVERPASS_ENDPOINTS', 'PROSPECT_RESULT_CAP',
  'buildOverpassQuery', 'overpassResponseIssue', 'prospectsTruncated', 'distanceMi', 'opensLate',
  'PROSPECT_NAME_CUES', 'scoreProspect', 'overpassToProspects', 'prospectToVenue',
  'OUTREACH_FOOTER_EXEMPT', 'outreachNeedsFooter', 'appendOutreachFooter',
  // Built-in Vegas venue directory + its venue mapper.
  'VENUE_TYPES', 'VENUE_DIRECTORY', 'directoryEntryToVenue',
  'directoryNameKey', 'DIRECTORY_GENERIC_WORDS', 'DIRECTORY_PLACE_WORDS', 'directoryKeyIsGeneric', 'findDirectoryMatch', 'enrichProspectFromDirectory',
]) pieces.push(extractDecl(g));

// Outreach sequences ("Today's Outreach") — constants before the brain that uses them.
for (const g of [
  'FOLLOWUP_DUE_DAYS', 'DAILY_OUTREACH_CAP', 'MAX_SEQUENCE_SENDS', 'SEQUENCE_STEP_DAYS',
  'addDaysISO', 'sendsToday', 'nextActionFor',
]) pieces.push(extractDecl(g));

// Pure functions. (Function declarations hoist, so order among them is not
// significant — grouped by concern for readability.)
for (const f of [
  'parseDuration', 'genId', 'getGenreParams', 'getCompositeEnergy', 'targetEnergyCurve', 'ENERGY_MIN_SPREAD', 'fitEnergyTarget', 'venueEnergyShift', 'isOpenerStyle', 'isCloserStyle',
  'templateStylePenalty',
  // Reference-clip (YouTube) helpers — parser, timestamp math, feedback, start-from-URL, embed.
  'getYTVideoId', 'tsToSeconds', 'ytStartFromUrl', 'ytUrlIssue', 'getYTEmbedUrl',
  // Attachment backup helpers — base64 <-> bytes/blob round-trip + byte formatter.
  'bytesToB64', 'b64ToBytes', 'blobToB64', 'b64ToBlob', 'fmtBytes', 'attRecordFromBytes', 'attRecordToBlob', 'attStorageErrorMessage',
  'backupReferencedAttachmentIds', 'planBackupRestore', 'replaceStoresAtomically',
  'LS_CROSS_TAB_IGNORE_RE', 'crossTabChangeMakesStale', 'RETIRED_STORE_RE', 'isRetiredStoreKey', 'clearRetiredStores', 'mapSetlistSongs', 'addAttachmentsToSong', 'WATERMARK_MAX_SIDE', 'WATERMARK_MAX_CHARS', 'fitWatermarkDims',
  'SNAPSHOT_GAP_MS', 'SNAPSHOT_RECOVER_MIN_AGE_MS', 'SNAPSHOT_MAX', 'nextSnapshotRing', 'pickRecoverySnapshot',
  'safeImageDataUrl', 'EPK_HTML_CSP',
  // Stage chart viewer — pure navigation core (renderer key, queue, page clamp, nav step).
  'resolveChartKind', 'buildChartQueue', 'clampChartPage', 'stageNavStep',
  // Page-pin markers — normalize/sort + next/prev marker page.
  'normalizeMarks', 'nextMarkPage',
  // Notation format registry + ChordPro engine (consts + pure fns; decls don't run at load).
  'CHART_EXT_FORMATS', 'NOTE_TO_PC', 'PC_SHARP', 'PC_FLAT', 'CHORDPRO_SECTION',
  'chartExt', 'resolveChartFormat', 'transposeNote', 'transposeChord', 'parseChordProLine', 'parseChordPro',
  // Audio/MIDI pure helpers.
  'isRenderableChart', 'beatIntervalMs', 'midiProgramChange', 'midiControlChange',
  // Hub → apps: which family app takes an attachment + its envelope (uses the vendored FamilyContract).
  'HUB_SOURCE', 'HUB_MIDI_EXTS', 'hubRefFor', 'hubOpenTargets', 'hubStartChartCsmpn', 'buildHubHandoff', 'hubChartHeader', 'ROAD_MASTER', 'roadVersionOf', 'buildSongRoad', 'roadClock', 'roadFormLine', 'roadMinutes', 'roadChartAttachment', 'buildRoadMapHandoff',
  // Apps → hub: a chart that comes back (which song, what changes, what is stored).
  'HUB_FILE_FORMATS', 'hubText', 'hubSame', 'hubInboxFiles', 'planHubInbox', 'hubSongChange', 'hubWritePlan', 'applyHubChange', 'hubNewSong', 'latestHubItems', 'setlistsWithLibraryCharts',
  // Annotation geometry (key + eraser hit-test).
  'annoKey', 'pointSegDist', 'strokeNearPoint',
  // Chart→song fuzzy matcher + OCR title heuristic (F1).
  'TITLE_NOISE_RE', 'normalizeTitle', 'titleTokens', 'titleSimilarity', 'fuzzyMatchSong', 'ocrTitleGuess',
  // Tonal-gravity helpers + the transition scorer they compose into.
  'normalizeKey_TG', 'getCircleIndex_TG', 'circleDistance_TG', 'areRelativeKeys_TG',
  'areParallelKeys_TG', 'circleDirection_TG', 'anchorKeyBonus_TG', 'determineAnchorKey_TG',
  'isContrastSlot_TG', 'calculateTonalTransitionScore_TG',
  'calculateSetlistQualityScore', 'generateTonalDiagnostics_TG',
  'simulatedAnnealingOptimize',
  // Set-length modes (time vs whole library) — before the core generator that uses them.
  'LIBRARY_FILL_UNDERSHOOT', 'libraryDistributedDurations', 'resolveSetDurations',
  'distributeLeftoverSongs',
  'generateSetlistsCore', 'generateSetlistsCore_WithTonalGravity',
  'validateGenerationConstraints',
]) pieces.push(extractDecl(f));

const EXPORTS = [
  'GENRE_DATABASE', 'GENRE_PARAMS', 'ENERGY_MAP', 'ENERGY_ARC_SHAPES', 'SET_STRUCTURE_TEMPLATES',
  'parseDuration', 'getGenreParams', 'getCompositeEnergy', 'targetEnergyCurve', 'ENERGY_MIN_SPREAD', 'fitEnergyTarget', 'venueEnergyShift', 'isOpenerStyle', 'isCloserStyle', 'templateStylePenalty',
  'getYTVideoId', 'tsToSeconds', 'ytStartFromUrl', 'ytUrlIssue', 'getYTEmbedUrl',
  'bytesToB64', 'b64ToBytes', 'blobToB64', 'b64ToBlob', 'fmtBytes', 'attRecordFromBytes', 'attRecordToBlob', 'attStorageErrorMessage',
  'backupReferencedAttachmentIds', 'planBackupRestore', 'replaceStoresAtomically',
  'LS_CROSS_TAB_IGNORE_RE', 'crossTabChangeMakesStale', 'RETIRED_STORE_RE', 'isRetiredStoreKey', 'clearRetiredStores', 'mapSetlistSongs', 'addAttachmentsToSong', 'WATERMARK_MAX_SIDE', 'WATERMARK_MAX_CHARS', 'fitWatermarkDims',
  'SNAPSHOT_GAP_MS', 'SNAPSHOT_RECOVER_MIN_AGE_MS', 'SNAPSHOT_MAX', 'nextSnapshotRing', 'pickRecoverySnapshot',
  'safeImageDataUrl', 'EPK_HTML_CSP',
  'resolveChartKind', 'buildChartQueue', 'clampChartPage', 'stageNavStep',
  'normalizeMarks', 'nextMarkPage',
  'chartExt', 'resolveChartFormat', 'transposeNote', 'transposeChord', 'parseChordProLine', 'parseChordPro',
  'isRenderableChart', 'beatIntervalMs', 'midiProgramChange', 'midiControlChange',
  'HUB_SOURCE', 'hubRefFor', 'hubOpenTargets', 'hubStartChartCsmpn', 'buildHubHandoff', 'hubChartHeader', 'ROAD_MASTER', 'roadVersionOf', 'buildSongRoad', 'roadClock', 'roadFormLine', 'roadMinutes', 'roadChartAttachment', 'buildRoadMapHandoff',
  'hubInboxFiles', 'planHubInbox', 'hubSongChange', 'hubWritePlan', 'applyHubChange', 'hubNewSong', 'latestHubItems', 'setlistsWithLibraryCharts',
  'annoKey', 'pointSegDist', 'strokeNearPoint',
  'normalizeTitle', 'titleTokens', 'titleSimilarity', 'fuzzyMatchSong', 'ocrTitleGuess',
  'normalizeKey_TG', 'circleDistance_TG', 'determineAnchorKey_TG', 'calculateTonalTransitionScore_TG',
  'calculateSetlistQualityScore', 'generateTonalDiagnostics_TG', 'simulatedAnnealingOptimize',
  'generateSetlistsCore', 'generateSetlistsCore_WithTonalGravity', 'validateGenerationConstraints',
  'libraryDistributedDurations', 'resolveSetDurations', 'distributeLeftoverSongs',
  'GMAIL_REPLY_CHECK_COOLDOWN_MS', 'gmailB64Utf8', 'gmailBase64Url', 'gmailEncodeHeader',
  'gmailBuildRfc2822', 'gmailReplyCheckCandidates', 'gmailMessageKind', 'gmailClassifyThread',
  'venueEmailBounced', 'applyVenuePatch',
  'venueNeedsEmail', 'googleEmailSearchUrl', 'CALL_OUTCOMES', 'applyCallOutcome', 'buildCallScript',
  'DAILY_OUTREACH_CAP', 'MAX_SEQUENCE_SENDS', 'SEQUENCE_STEP_DAYS', 'addDaysISO', 'sendsToday', 'nextActionFor',
  'VENUE_FORMATS', 'genTrackingToken', 'epkVenueSlug', 'SOLO_DUO_FORMATS', 'epkBaseForFormat', 'epkBaseForVenue', 'epkLinkForVenue',
  'BLANK_VENUE', 'PROSPECT_AREAS', 'PROSPECT_KINDS', 'OVERPASS_ENDPOINTS', 'PROSPECT_RESULT_CAP',
  'buildOverpassQuery', 'overpassResponseIssue', 'prospectsTruncated', 'distanceMi', 'opensLate',
  'scoreProspect', 'overpassToProspects', 'prospectToVenue',
  'outreachNeedsFooter', 'appendOutreachFooter',
  'VENUE_TYPES', 'VENUE_DIRECTORY', 'directoryEntryToVenue',
  'directoryNameKey', 'DIRECTORY_GENERIC_WORDS', 'DIRECTORY_PLACE_WORDS', 'directoryKeyIsGeneric', 'findDirectoryMatch', 'enrichProspectFromDirectory',
  'MIN_LEARN_SAMPLE', 'venueOutcome', 'collectOutreachStats', 'smoothedRate', 'typeScoreMultiplier', 'bestStatInsight',
  'ARR_ROLES', 'ARR_SECTIONS', 'ARR_SECTION_LABELS', 'ARR_FIELDS', 'ARR_ROLE_IMPORT_HEADERS',
  'ARR_SECTION_IMPORT_HEADERS', 'ARR_FIELD_IMPORT_HEADERS', 'ARR_FIELD_EXPORT_HEADERS',
  'parseArrangement', 'serializeArrangement', 'hasArrangementData', 'getArrangementCue',
  'classifyArrLine', 'deriveArrangementSections',
  'repairNotationMojibake', 'repairRomanChain', 'sanitizeNotation',
  'buildStageSetlistModel', 'buildArrangementGuideModel', 'pdfSafeText',
  'PDF_DOC_KINDS', 'PDF_DOC_LABELS', 'DEFAULT_PDF_SETTINGS',
  'generateStageSetlistPDF', 'generateArrangementGuidePDF', 'pdfExportFilename',
  'ENERGY_PROFILE_FIELDS', 'extractEnergyProfile', 'applyEnergyProfile',
  'pdfEncodeArrangementData', 'arrB64Decode', 'pdfDecodeArrangementData',
  'arrRowText', 'pdfParseArrangementNotesVisible', 'pdfParseArrangementGuideVisible', 'pdfParseArrangementNotes',
  'pdfLooksLikeArrangementNotes',
  'arrTitleKey', 'arrNoteMatchesTitle', 'normalizeArtistKey', 'artistKeysMatch', 'bestNoteForSong',
  'arrApplyNoteToArrangement', 'mergeArrangementFillEmpty', 'ARR_DEDUPE_DROP_ROLES', 'ARR_AUTO_ROLE_TAGS', 'arrDupKey', 'dedupeArrangement',
  'stripFootnoteNum', 'flattenSetlistSongs', 'csvArrangementFromRow',
  'pdfParseBandHelperSets', 'guardCSVCell', 'bhStackedRowIsMeta', 'pdfDataCopy',
  'structureNoteText', 'formatNoteText', 'condenseNoteText', 'noteCueTags', 'noteChordsIn',
  'noteSplitSentences', 'guideNoteRuns', 'GUIDE_NOTE_STYLES',
  'DEFAULT_SONG_MINUTES', 'MASTER_LIBRARY', 'MASTER_LIBRARY_PREVIOUS', 'masterTitleKey', 'buildMasterLibrarySongs', 'mergeMasterLibrary',
  'WORKSHOP_PLAYLIST_DEFAULT_URL', 'WORKSHOP_PLAYLIST_QR_SRC', 'normalizePlaylistUrl', 'workshopPlaylistFor', 'MOVE_LATER_MS', 'moveNoticeDue',
];

// Minimal browser shims the algorithm touches (genId uses window.crypto).
const preamble = `
  const window = { crypto: (typeof globalThis.crypto !== 'undefined' ? globalThis.crypto : undefined) };
  const crypto = window.crypto;
`;

let sandbox;
try {
  const body = preamble + '\n' + pieces.join('\n\n') + '\n\nreturn { ' + EXPORTS.join(', ') + ' };';
  // The vendored family files are browser globals in the app (window.FamilyContract, window.BandNotes).
  sandbox = new Function('FamilyContract', 'BandNotes', body)(require('../vendor/family-contract.js'), require('../vendor/band-notes.js'));
} catch (e) {
  throw new Error('extract-algorithm: failed to evaluate lifted source — ' + e.message);
}

module.exports = sandbox;
