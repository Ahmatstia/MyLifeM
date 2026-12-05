/* global __dirname */
// Exercise the production picker with fixture hooks and audio; no device files or settings.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const React = require('react');
const fixture = fs.readFileSync(path.join(__dirname, 'check-ui.cjs'), 'utf8');
const prefix = fixture.slice(0, fixture.indexOf('const load = createLoader();'));
const kit = new Function('require', 'module', 'exports', '__dirname', prefix + '\nreturn {createLoader,restore(){Module._load=originalLoad;}};')(require, {exports:{}}, {}, __dirname);
function nodes(el) {
  return el && typeof el === 'object'
    ? [el, ...React.Children.toArray(el.props?.children).flatMap(nodes), ...nodes(el.props?.footer)] : [];
}
async function check(mode) {
  const state = [], dependencies = [], effects = [];
  let index = 0, effectIndex = 0, closed = 0, picked = null, failure = false;
  const selected = [], played = [];
  const track = {id:'custom-1',name:'Audio HP',uri:'file://private/audio.mp3',isBuiltIn:false};
  const hooks = {...React,
    useState(initial) { const i = index++; if (!(i in state)) state[i] = initial; return [state[i], next => {state[i] = next;}]; },
    useEffect(work, deps) {const i = effectIndex++; if (!dependencies[i] || deps.some((v,j) => v !== dependencies[i][j])) effects.push(work); dependencies[i] = deps;},
  };
  const load = kit.createLoader({react:hooks, '@/shared/ui': {AppBottomSheet:'sheet',AppText:'text',Banner:'banner',Button:'button'},
    '@/features/task-manager/data/services/task-alarm-audio.service': {TaskAlarmAudioService:{
      stopPreview(){}, isTrackAvailable(){return true;}, async previewTrack(value){played.push(value);return !failure;},
      async pickCustomSongFromDevice(){return picked;},
    }},
  });
  const Picker = load('src/features/tasks/presentation/components/alarm-sound-picker-sheet.tsx').AlarmSoundPickerSheet;
  const props = {visible:true,mode,selectedTrackId:'old',selectedTrackName:'Lama',selectedTrackUri:'file://old.mp3',
    globalDefault:{id:'old',name:'Lama',uri:'file://old.mp3'},onClose(){closed++;},onSelect(value){selected.push(value);}};
  function render() {index = effectIndex = 0; const tree = Picker(props); while(effects.length) effects.shift()(); return tree;}
  const find = (tree,key,value) => nodes(tree).find(el => el.props?.[key] === value);
  let tree = render();
  await find(tree,'accessibilityLabel','Pilih audio dari perangkat').props.onPress();
  assert.equal(selected.length,0,'Cancelling device picker changes no selection');
  picked = track;
  await find(render(),'accessibilityLabel','Pilih audio dari perangkat').props.onPress();
  tree = render();
  assert.equal(closed,0,'Imported file stays available for preview');
  assert.equal(selected.length,0,'Import requires confirmation before applying');
  assert.ok(find(tree,'children','Dipilih: Audio HP'));
  await find(tree,'accessibilityLabel','Pratinjau suara aktif').props.onPress();
  assert.deepEqual(played,[track],'Preview plays the imported file');
  await find(render(),'accessibilityLabel','Hentikan pratinjau suara').props.onPress();
  failure = true;
  await find(render(),'accessibilityLabel','Pratinjau suara aktif').props.onPress();
  assert.ok(find(render(),'message','Pratinjau suara belum dapat diputar di perangkat ini.'));
  find(render(),'title','Gunakan audio').props.onPress();
  assert.deepEqual(selected,[{trackId:track.id,trackName:track.name,trackUri:track.uri}]);
  assert.equal(closed,1);
  props.visible=false;render();
  props.visible=true;tree=render();
  assert.ok(find(tree,'title','Tutup'),'Reopening discards the pending candidate');
  console.log('PASS: import, cancel, preview/stop, playback failure, confirmation and reopen ('+mode+')');
}
(async()=>{try{await check('global');await check('task');}finally{kit.restore();}})().catch(e=>{console.error(e);process.exitCode=1;});
