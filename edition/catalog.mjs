const sections = [
  {
    key: 'entrance',
    title: '堤口',
    body: [
      ['sluice', '凌晨的第一班渡船穿过船闸，值勤的人把绳圈放在木桩上，等船底的水声漫过石阶。'],
      ['map', '薄雾退去以前，码头的图名还看不清，只能从刻在黄铜上的间距认出旧岸线。'],
      ['lamp', '工人依次熄掉三盏灯，最后留下一盏照着图版上的零刻线。'],
    ],
  },
  {
    key: 'sounding',
    title: '测深',
    body: [
      ['drift', '上午出船的测量员从西堤边放下铅锤。水底的斜坡与岸上的标尺隔着一阵缓慢的漂流。'],
      ['mark', '第三格和第四格之间有一道几乎看不出的墨线，适合检查窄版样张在折行时的读序。'],
      ['ledger', '收回铅锤以后，记录员把潮位的变化写进格子，再从北侧的小路回到工房。'],
    ],
  },
  {
    key: 'shadows',
    title: '影迹',
    body: [
      ['wall', '午后的影子挪到浅色墙根，过门的人都把图纸往靠光的一面偏一点。'],
      ['margin', '匠人把折角放平，逐行检查窄边的边签，确认标注留在原句旁。'],
      ['dust', '旧纸沾上了灰，但斜着看还能认出两次磨刀之间留下的细线。'],
    ],
  },
  {
    key: 'register',
    title: '刻度',
    body: [
      ['base', '刻度的基线沿装订线排开。量尺第一次贴到左缘时，最细的一格也应该露出。'],
      ['scale', '图版下面的解释句比图宽稍短，适合观察打开尺寸说明时的版面运动。'],
      ['align', '将这一个段落留在窗口中央，再远行核对另一份纸张样本。'],
    ],
  },
  {
    key: 'transfer',
    title: '交接',
    body: [
      ['wrap', '天黑以前，寄来清单的人把散开的三页按边角号码重新排好。'],
      ['proof', '每份样张都有一段能在复验时再次找到的句子，还有一条描述所用图版的签注。'],
      ['end', '关门之前，最后一次检查图上的光和桌上的光指的是同一处。'],
    ],
  },
];

export const editions = {
  morning: { label: '晨刊初校', subtitle: '堤岸记 · 第一版', accent: 'moss', plate: 'fog' },
  revised: { label: '晨刊复校', subtitle: '堤岸记 · 第二版', accent: 'rust', plate: 'tide' },
  evening: { label: '夜刊校样', subtitle: '堤岸记 · 夜间附刊', accent: 'slate', plate: 'dusk' },
};

const replacements = {
  revised: {
    mark: '第四格旁添了一道细墨线。复校样张需要保留带有刻度的那一句，连同折行后的文字位置。',
    margin: '匠人把折角放平，逐行检查双面纸的边签。复校时，校样员要在灯下核对折行。',
    scale: '图版下面的解释句现在增补了右栏的刻度说明，复校时要见到段末。',
  },
  evening: {
    lamp: '工人只留一盏背向旧岸线的灯，供下一班记录员检查夜刊样张。',
    base: '夜刊刻度从图版的右侧读起，纸张规格与晨刊不同。',
    proof: '独立附刊的图稿签注需要和这张样纸一起事后复验。',
  },
};

export const measures = {
  wide: { label: '标准版', width: 660, columns: 1, gap: 20 },
  narrow: { label: '窄版', width: 438, columns: 1, gap: 16 },
  spread: { label: '对开版', width: 768, columns: 2, gap: 27 },
};

export const resourceProfiles = {
  quick: '即时图版',
  slow: '慢速图版',
  staged: '分段图版',
};

export function settings(input = {}) {
  return {
    edition: Object.hasOwn(editions, input.edition) ? input.edition : 'morning',
    measure: Object.hasOwn(measures, input.measure) ? input.measure : 'wide',
    profile: Object.hasOwn(resourceProfiles, input.profile) ? input.profile : 'quick',
  };
}

export function readEdition(key) {
  const edition = editions[key] ?? editions.morning;
  const replacementsForEdition = replacements[key] ?? {};
  return {
    ...edition,
    key: Object.hasOwn(editions, key) ? key : 'morning',
    sections: sections.map(section => ({
      key: section.key,
      title: section.title,
      sentences: section.body.map(([id, text]) => ({
        id,
        text: replacementsForEdition[id] ?? text,
      })),
    })),
  };
}

export function findSentence(edition, id) {
  for (const section of readEdition(edition).sections) {
    const index = section.sentences.findIndex(sentence => sentence.id === id);
    if (index < 0) continue;
    return {
      ...section.sentences[index],
      section: section.key,
      sectionTitle: section.title,
      index,
    };
  }
  return null;
}

export function defaultSentence(edition, sectionKey) {
  const all = readEdition(edition).sections;
  const section = all.find(entry => entry.key === sectionKey) ?? all[0];
  return findSentence(edition, section.sentences[0].id);
}
