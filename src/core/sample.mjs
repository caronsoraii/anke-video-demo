export const DEMO_TITLE = "雾港夜班邮局";

export const DEMO_TEXT = `# 雾港夜班邮局

【场景：十三号码头 · 雨夜】
雾港的雨，总在末班船离岸以后才肯落下。
十三号码头的旧邮局，只在这样的夜里营业。

【场景：旧邮局 · 柜台】
年糕：今日收信一封……咦，收件地址怎么是空的？
年糕：收件人写着「给明天的自己」。这可难办了，明天还没到呢。
小灯：守则第三条：没有地址的信，要交给今晚最先遇见明天的人。
年糕：那我该往哪边去找呢？【1d10：2】
1 去灯塔问守夜人
2 去还亮着灯的售票处
3 跟着流浪的雾走
4 敲开面包房的窗
5 把信交给漂流瓶
6 等一只路过的海鸥
7 去阁楼翻旧航线图
8 给邮筒唱一首歌
9 留在原地等到天亮
10 大成功／大失败

【场景：十三号码头 · 雨中】
还亮着灯的售票处，就在码头尽头。
年糕的夜视【1d100：57+15=72】（高于60就能看清售票处里的动静）

【场景：渡轮售票处 · 窗边】
窗里真的有人——一只戴水手帽的小纸船，正把灯光当作海浪练习敬礼。
小灯：看来，它一直在等一封写给明天的信。
年糕：那就替明天收好。等天亮，再亲手交给她。

【场景：雾港 · 雨后清晨】
雾港的雨停了。第一班渡轮的汽笛，替明天按响了门铃。

作者碎碎念：本来想让年糕去灯塔的。骰子选了售票处，看来它比我更懂雾港。`;

export const DEMO_PROJECT_INFO = {
  schema: "dice-reel.project/0.1",
  title: DEMO_TITLE,
  subtitle: "一封写给明天的信",
  cover: {
    kicker: "潮声小路 · 安科试作",
    duration: 3.4,
    seal: "原文保真重演"
  }
};

export const SPEAKERS = {
  年糕: { id: "niangao", color: "#ffbd69" },
  小灯: { id: "xiaodeng", color: "#79dfd0" }
};

export const BACKGROUNDS = [
  { id: "rainPier", label: "十三号码头 · 雨夜" },
  { id: "postOffice", label: "旧邮局 · 柜台" },
  { id: "ticketWindow", label: "渡轮售票处 · 窗边" },
  { id: "dawnHarbor", label: "雾港 · 雨后清晨" }
];

export const EXPRESSIONS = [
  { id: "neutral", label: "自然" },
  { id: "happy", label: "开心" },
  { id: "surprised", label: "惊讶" },
  { id: "focused", label: "专注" }
];

export const KIND_LABELS = {
  titleCard: "片头",
  narrative: "叙事",
  dialogue: "对白",
  choiceRoll: "选项骰",
  valueRoll: "数值骰",
  checkRoll: "数值检定",
  aside: "作者手记",
  image: "图片"
};
