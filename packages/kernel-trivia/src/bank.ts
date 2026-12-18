import type { TriviaBank, TriviaQuestion } from './types';

/** Original, self-written general knowledge questions (no third-party question bank). */
export const TRIVIA_BANK_STARTER: readonly TriviaQuestion[] = [
  { id: 's01', q: '太阳从哪个方向升起？', options: ['东方', '西方', '南方', '北方'], answer: 0, explain: '地球自西向东自转，所以我们看到太阳东升西落。' },
  { id: 's02', q: '水在标准大气压下的沸点是多少摄氏度？', options: ['90℃', '110℃', '120℃', '100℃'], answer: 3, explain: '在一个标准大气压下，纯水的沸点是 100℃。' },
  { id: 's03', q: '平年一年有多少天？', options: ['364 天', '365 天', '366 天', '367 天'], answer: 1, explain: '平年 365 天，闰年 366 天。' },
  { id: 's04', q: '彩虹通常由几种主要颜色组成？', options: ['5 种', '6 种', '7 种', '8 种'], answer: 2, explain: '通常说彩虹有红、橙、黄、绿、蓝、靛、紫七种颜色。' },
  { id: 's05', q: '人体面积最大的器官是什么？', options: ['心脏', '皮肤', '肝脏', '肺'], answer: 1, explain: '皮肤覆盖全身，是人体面积最大、重量也最重的器官。' },
  { id: 's06', q: '蜜蜂采蜜时主要帮助植物做什么？', options: ['光合作用', '呼吸', '吸收水分', '传播花粉'], answer: 3, explain: '蜜蜂在花间穿梭时会把花粉带到其他花朵上，完成传粉。' },
  { id: 's07', q: '常被称为“人类最忠实的朋友”的动物是？', options: ['狗', '猫', '马', '兔子'], answer: 0, explain: '狗陪伴人类已有上万年历史，常被称为人类最忠实的朋友。' },
  { id: 's08', q: '地球唯一的天然卫星是什么？', options: ['火星', '金星', '月球', '太阳'], answer: 2, explain: '月球是地球唯一的天然卫星。' },
  { id: 's09', q: '一天有多少小时？', options: ['24 小时', '12 小时', '18 小时', '36 小时'], answer: 0, explain: '地球自转一周约 24 小时，也就是一天。' },
  { id: 's10', q: '冰融化成水属于什么变化？', options: ['物理变化', '化学变化', '核变化', '生物变化'], answer: 0, explain: '冰和水是同一种物质的不同状态，没有生成新物质，属于物理变化。' },
  { id: 's11', q: '人体的正常体温大约是多少摄氏度？', options: ['32℃', '37℃', '42℃', '46℃'], answer: 1, explain: '健康成年人的腋下体温通常在 36～37℃ 左右。' },
  { id: 's12', q: '一个标准足球队在场上比赛时有多少名球员？', options: ['9 名', '10 名', '11 名', '12 名'], answer: 2, explain: '每支足球队场上 11 人，其中包括 1 名守门员。' },
  { id: 's13', q: '在北半球，通常哪个季节白天最长？', options: ['春季', '秋季', '冬季', '夏季'], answer: 3, explain: '北半球夏至前后太阳直射北回归线，白昼最长。' },
  { id: 's14', q: '植物进行光合作用主要需要吸收什么？', options: ['氧气和氮气', '食盐和水', '二氧化碳和氧气', '水和二氧化碳'], answer: 3, explain: '植物在有光的条件下，利用二氧化碳和水合成有机物并释放氧气。' },
  { id: 's15', q: '温度单位“℃”的中文名称是什么？', options: ['华氏度', '摄氏度', '开尔文', '焦耳'], answer: 1, explain: '℃ 是摄氏温标，单位名称是摄氏度。' },
  { id: 's16', q: '下列哪种水果以富含维生素 C 著称？', options: ['猕猴桃', '苹果', '香蕉', '西瓜'], answer: 0, explain: '猕猴桃的维生素 C 含量很高，常被称为“维 C 之王”。' },
  { id: 's17', q: '声音在下列哪种介质中传播得最快？', options: ['空气', '水', '真空', '钢铁'], answer: 3, explain: '一般来说，声音在固体中比在液体和气体中传播得更快。' },
  { id: 's18', q: '一个世纪是多少年？', options: ['10 年', '50 年', '100 年', '1000 年'], answer: 2, explain: '一个世纪是 100 年。' },
  { id: 's19', q: '用流动水和肥皂洗手，揉搓时间至少建议达到多久？', options: ['5 秒', '20 秒', '2 秒', '1 分钟以上'], answer: 1, explain: '卫生建议通常是用流动水和肥皂揉搓至少 20 秒。' },
  { id: 's20', q: '太阳系中体积最大的行星是哪一颗？', options: ['地球', '火星', '木星', '土星'], answer: 2, explain: '木星是太阳系中体积和质量都最大的行星。' },
];

export const TRIVIA_BANK_CLASSIC: readonly TriviaQuestion[] = [
  { id: 'c01', q: '世界上面积最大的海洋是？', options: ['大西洋', '印度洋', '太平洋', '北冰洋'], answer: 2, explain: '太平洋是地球上面积最大、最深的海洋。' },
  { id: 'c02', q: '中国最长的河流是哪一条？', options: ['黄河', '珠江', '黑龙江', '长江'], answer: 3, explain: '长江全长约 6300 千米，是中国第一长河。' },
  { id: 'c03', q: '地球自转一周大约需要多长时间？', options: ['24 小时', '12 小时', '30 天', '365 天'], answer: 0, explain: '地球自转一周约 24 小时，形成昼夜交替。' },
  { id: 'c04', q: '提出“日心说”的科学家是谁？', options: ['哥白尼', '牛顿', '伽利略', '开普勒'], answer: 0, explain: '波兰天文学家哥白尼提出了太阳为中心的“日心说”。' },
  { id: 'c05', q: '《西游记》的作者是谁？', options: ['罗贯中', '施耐庵', '吴承恩', '曹雪芹'], answer: 2, explain: '《西游记》是明代小说家吴承恩创作的长篇神魔小说。' },
  { id: 'c06', q: '光在真空中的速度约为每秒多少千米？', options: ['3 万', '300 万', '3000 万', '30 万'], answer: 3, explain: '光在真空中的速度约为 299792 千米/秒，约 30 万千米/秒。' },
  { id: 'c07', q: '世界上海拔最高的山峰是哪座？', options: ['乔戈里峰', '干城章嘉峰', '洛子峰', '珠穆朗玛峰'], answer: 3, explain: '珠穆朗玛峰海拔 8848 米以上，是世界第一高峰。' },
  { id: 'c08', q: '水的化学式是什么？', options: ['H₂O', 'CO₂', 'O₂', 'NaCl'], answer: 0, explain: '一个水分子由两个氢原子和一个氧原子组成，化学式为 H₂O。' },
  { id: 'c09', q: '唐朝著名诗人中，被后人称为“诗仙”的是谁？', options: ['杜甫', '白居易', '李白', '王维'], answer: 2, explain: '李白诗风豪放飘逸，被后人尊称为“诗仙”。' },
  { id: 'c10', q: '北极星位于哪个星座？', options: ['大熊座', '猎户座', '仙后座', '小熊座'], answer: 3, explain: '北极星位于小熊座的尾部。' },
  { id: 'c11', q: '人体中负责运输氧气的主要细胞是？', options: ['白细胞', '血小板', '红细胞', '神经细胞'], answer: 2, explain: '红细胞内的血红蛋白负责结合并运输氧气。' },
  { id: 'c12', q: '世界上面积最大的热带沙漠是？', options: ['撒哈拉沙漠', '戈壁沙漠', '塔克拉玛干沙漠', '阿拉伯沙漠'], answer: 0, explain: '撒哈拉沙漠是世界上面积最大的热带沙漠。' },
  { id: 'c13', q: '我国古代四大发明中，用于航海定向的是？', options: ['造纸术', '指南针', '火药', '印刷术'], answer: 1, explain: '指南针用于辨别方向，对航海发展影响深远。' },
  { id: 'c14', q: '一个三角形的内角和是多少度？', options: ['90°', '180°', '270°', '360°'], answer: 1, explain: '在平面几何中，任意三角形的内角和都是 180°。' },
  { id: 'c15', q: '哪颗行星被称为“红色星球”？', options: ['金星', '火星', '水星', '木星'], answer: 1, explain: '火星表面富含氧化铁，呈现红色，被称为红色星球。' },
  { id: 'c16', q: '“床前明月光，疑是地上霜”的作者是谁？', options: ['杜甫', '李白', '苏轼', '王维'], answer: 1, explain: '这两句出自李白的《静夜思》。' },
  { id: 'c17', q: '人体缺乏哪种元素容易导致贫血？', options: ['钙', '铁', '锌', '碘'], answer: 1, explain: '铁是合成血红蛋白的重要原料，缺铁容易引起贫血。' },
  { id: 'c18', q: '长江上的三峡水利枢纽工程位于哪个省份？', options: ['湖北省', '湖南省', '江西省', '江苏省'], answer: 0, explain: '三峡工程位于湖北省宜昌市境内的长江干流上。' },
  { id: 'c19', q: '1 千米等于多少米？', options: ['10 米', '100 米', '1000 米', '10000 米'], answer: 2, explain: '1 千米 = 1000 米。' },
  { id: 'c20', q: '声音不能在下列哪种环境中传播？', options: ['空气', '水', '固体', '真空'], answer: 3, explain: '声音的传播需要介质，真空不能传声。' },
];

export const TRIVIA_BANK_MASTER: readonly TriviaQuestion[] = [
  { id: 'm01', q: '元素周期表中，原子序数为 1 的元素是？', options: ['氦', '锂', '碳', '氢'], answer: 3, explain: '原子序数为 1 的元素是氢（H），它只有一个质子。' },
  { id: 'm02', q: '“光年”是哪种物理量的单位？', options: ['长度', '时间', '速度', '质量'], answer: 0, explain: '光年指光在真空中一年所走过的距离，是长度单位。' },
  { id: 'm03', q: '人体中按质量计含量最多的元素是？', options: ['碳', '氢', '氧', '钙'], answer: 2, explain: '人体约三分之二是水，按质量计含量最多的元素是氧。' },
  { id: 'm04', q: '世界上面积最大的岛屿是？', options: ['马达加斯加岛', '加里曼丹岛', '新几内亚岛', '格陵兰岛'], answer: 3, explain: '格陵兰岛是世界上面积最大的岛屿。' },
  { id: 'm05', q: '我国现存最早的一部完整农书是？', options: ['《齐民要术》', '《天工开物》', '《农政全书》', '《本草纲目》'], answer: 0, explain: '北魏贾思勰所著的《齐民要术》是我国现存最早最完整的农书。' },
  { id: 'm06', q: '引起地球潮汐现象的主要天体是？', options: ['火星和金星', '月球和太阳', '地球和月球', '太阳和火星'], answer: 1, explain: '潮汐主要由月球和太阳对地球海水的引力作用共同造成，其中月球影响最大。' },
  { id: 'm07', q: '一个标准大气压约等于多少帕斯卡？', options: ['1.013×10³ Pa', '1.013×10⁴ Pa', '1.013×10⁵ Pa', '1.013×10⁶ Pa'], answer: 2, explain: '一个标准大气压约为 1.013×10⁵ Pa（约 101.3 千帕）。' },
  { id: 'm08', q: '被称为“微生物学之父”的科学家是？', options: ['巴斯德', '达尔文', '孟德尔', '弗莱明'], answer: 0, explain: '法国科学家路易·巴斯德在微生物学领域做了奠基性工作，被称为微生物学之父。' },
  { id: 'm09', q: '在计算机中，1 字节（Byte）等于多少位（bit）？', options: ['4 位', '16 位', '32 位', '8 位'], answer: 3, explain: '1 Byte = 8 bit，这是计算机存储的基本换算关系。' },
  { id: 'm10', q: '我国古代数学家祖冲之把圆周率精确到小数点后几位？', options: ['3 位', '5 位', '7 位', '9 位'], answer: 2, explain: '祖冲之把圆周率推算到 3.1415926 与 3.1415927 之间，精确到小数点后 7 位。' },
  { id: 'm11', q: '哪种维生素可以借助阳光在皮肤中合成？', options: ['维生素 A', '维生素 B12', '维生素 C', '维生素 D'], answer: 3, explain: '皮肤中的胆固醇衍生物在紫外线照射下可以转化为维生素 D。' },
  { id: 'm12', q: '太阳系中自转轴几乎“躺平”、像滚球一样自转的行星是？', options: ['天王星', '海王星', '土星', '木星'], answer: 0, explain: '天王星的自转轴倾角接近 98°，几乎是横躺着自转的。' },
  { id: 'm13', q: '世界上海拔最高的高原是？', options: ['青藏高原', '巴西高原', '蒙古高原', '伊朗高原'], answer: 0, explain: '青藏高原平均海拔 4000 米以上，被称为“世界屋脊”。' },
  { id: 'm14', q: '名画《蒙娜丽莎》的作者是谁？', options: ['梵高', '毕加索', '达·芬奇', '米开朗基罗'], answer: 2, explain: '《蒙娜丽莎》是意大利文艺复兴画家列奥纳多·达·芬奇的代表作。' },
  { id: 'm15', q: '声波属于哪种类型的波？', options: ['电磁波', '机械波', '光波', '引力波'], answer: 1, explain: '声波是介质振动形成的机械波，不能在真空中传播。' },
  { id: 'm16', q: '化学中，pH 值等于 7 的水溶液呈什么性？', options: ['酸性', '中性', '碱性', '强碱性'], answer: 1, explain: 'pH = 7 时溶液呈中性，小于 7 偏酸，大于 7 偏碱。' },
  { id: 'm17', q: '组成蛋白质的基本单位是？', options: ['核苷酸', '氨基酸', '葡萄糖', '脂肪酸'], answer: 1, explain: '蛋白质是由氨基酸通过肽键连接而成的大分子。' },
  { id: 'm18', q: '我国四大名著中，描写梁山一百零八将的是？', options: ['《三国演义》', '《水浒传》', '《红楼梦》', '《西游记》'], answer: 1, explain: '《水浒传》讲述了以宋江为首的梁山一百零八将的故事。' },
  { id: 'm19', q: '下列哪个是我国自主研发的全球卫星导航系统？', options: ['GPS', '伽利略', '格洛纳斯', '北斗'], answer: 3, explain: '北斗卫星导航系统是我国自主建设运行的全球卫星导航系统。' },
  { id: 'm20', q: '一个正方体有多少条棱？', options: ['6 条', '8 条', '12 条', '16 条'], answer: 2, explain: '正方体有 6 个面、8 个顶点和 12 条棱。' },
];

export const TRIVIA_BANKS: Readonly<Record<TriviaBank, readonly TriviaQuestion[]>> = {
  starter: TRIVIA_BANK_STARTER,
  classic: TRIVIA_BANK_CLASSIC,
  master: TRIVIA_BANK_MASTER,
};

export const TRIVIA_BANK_LABEL: Readonly<Record<TriviaBank, string>> = {
  starter: '入门',
  classic: '进阶',
  master: '高手',
};

const BY_ID = new Map<string, TriviaQuestion>();
for (const bank of Object.values(TRIVIA_BANKS)) {
  for (const q of bank) BY_ID.set(q.id, q);
}

export function bankQuestions(bank: TriviaBank): readonly TriviaQuestion[] {
  return TRIVIA_BANKS[bank];
}

export function questionById(id: string): TriviaQuestion {
  const found = BY_ID.get(id);
  if (!found) throw new Error(`Unknown trivia question: ${id}`);
  return found;
}