(function () {
  "use strict";

  // 人教版《物理 必修 第二册》2019 版 PDF 页序映射。
  // spot 坐标以教材原页图片为基准，单位为百分比：x/y 左上角，w/h 宽高。
  var CHAPTERS = [
    {
      no: "第五章", title: "抛体运动", introPage: 6,
      lead: "研究曲线运动的速度方向，用运动的合成与分解处理平面运动，并通过实验探究平抛运动规律。",
      sections: [
        {
          title: "1 曲线运动", start: 7, end: 10,
          text: "曲线运动的速度方向沿轨迹切线；合力与速度不共线时物体做曲线运动。",
          formula: "v 沿切线方向",
          spots: [
            { page: 7, x: 57, y: 25, w: 31, h: 14, demo: "circular", label: "砂轮火花与链球：速度沿切线" },
            { page: 7, x: 10, y: 70, w: 22, h: 16, demo: "fig544-horizontal", label: "图5.1-1 钢球离开轨道时的速度方向" },
            { page: 9, x: 7.5, y: 10.5, w: 28.5, h: 13.5, demo: "fig513-ball", label: "图5.1-3 钢球的运动轨迹（原图复刻）" },
            { page: 9, x: 49, y: 58.5, w: 39, h: 23.5, demo: "fig514-dart", label: "图5.1-4 飞镖的运动轨迹（原图复刻）" }
          ]
        },
        {
          title: "2 运动的合成与分解", start: 11, end: 14,
          text: "平面运动可分解为两个相互垂直方向上的分运动，分运动独立进行、等时合成。",
          formula: "v合 = v₁ + v₂（矢量合成）",
          spots: [
            { page: 11, x: 59, y: 18, w: 23, h: 14, demo: "fig544-horizontal", label: "问题情境：游泳时水流与人速的合成" },
            { page: 11, x: 10, y: 62, w: 22, h: 20, demo: "uniform", label: "图5.2-1 蜡块运动的合成" }
          ]
        },
        {
          title: "3 实验：探究平抛运动的特点", start: 15, end: 18,
          text: "通过频闪照片与对比实验，分别研究平抛运动在水平与竖直方向上的分运动。",
          formula: "水平匀速，竖直自由落体",
          spots: [
            { page: 15, x: 9, y: 74, w: 24, h: 14, demo: "fig544-horizontal", label: "图5.3-1 小球平抛运动的频闪照片" },
            { page: 16, x: 70, y: 73, w: 20, h: 16, demo: "fig544-horizontal", label: "图5.3-2 研究平抛运动的竖直分运动" }
          ]
        },
        {
          title: "4 抛体运动的规律", start: 19, end: 26,
          text: "把平抛运动分解为水平匀速直线运动与竖直自由落体运动，推导出速度与位移公式及抛物线轨迹方程。",
          formula: "x = v₀t　y = ½gt²　y = gx²/(2v₀²)",
          spots: [
            { page: 19, x: 60, y: 18, w: 20, h: 17, demo: "fig544-horizontal", label: "问题情境：排球平击后的运动" },
            { page: 19, x: 10, y: 60, w: 20, h: 18, demo: "fig544-horizontal", label: "图5.4-1 速度的分解" },
            { page: 21, x: 10, y: 10, w: 80, h: 12, demo: "fig544-horizontal", label: "平抛运动轨迹方程" },
            { page: 22, x: 70, y: 74, w: 25, h: 17, demo: "fig545-oblique", label: "图5.4-5 斜抛物体的轨迹" }
          ]
        }
      ]
    },
    {
      no: "第六章", title: "圆周运动", introPage: 27,
      lead: "用线速度、角速度、周期描述圆周运动，理解向心力与向心加速度的来源与方向。",
      sections: [
        {
          title: "1 圆周运动", start: 28, end: 31,
          text: "线速度描述沿圆弧运动的快慢，角速度描述半径转动的快慢，二者由半径联系。",
          formula: "v = Δs/Δt　v = ωr　T = 2π/ω",
          spots: [
            { page: 28, x: 63, y: 25, w: 25, h: 20, demo: "ch6-circular", label: "自行车大、小齿轮的运动比较" },
            { page: 28, x: 70, y: 58, w: 18, h: 14, demo: "ch6-linear-velocity", label: "图6.1-1 曲线运动的线速度" },
            { page: 29, x: 12, y: 60, w: 24, h: 20, demo: "ch6-angular-velocity", label: "图6.1-3 曲线运动的角速度" },
            { page: 30, x: 62, y: 6, w: 26, h: 15, demo: "ch6-circular", label: "图6.1-4 旋转木马：周期与转速" },
            { page: 30, x: 8, y: 4, w: 26, h: 11, video: "carousel-intro", demo: "ch6-angular-velocity", label: "真人引子：旋转木马上的内外圈" }
          ]
        },
        {
          title: "2 向心力", start: 32, end: 35,
          text: "做圆周运动的物体所受合力指向圆心，这个合力称为向心力，其作用是改变速度方向。",
          formula: "Fₙ = mv²/r = mω²r",
          spots: [
            { page: 32, x: 60, y: 18, w: 23, h: 16, demo: "circular", label: "空中飞椅的圆周运动" },
            { page: 32, x: 66, y: 52, w: 23, h: 12, demo: "circular", label: "图6.2-1 研究小球所受合力的方向" }
          ]
        },
        {
          title: "3 向心加速度", start: 36, end: 39,
          text: "匀速圆周运动的加速度指向圆心，由牛顿第二定律可求得向心加速度的大小。",
          formula: "aₙ = v²/r = ω²r",
          spots: [
            { page: 36, x: 62, y: 18, w: 22, h: 16, demo: "orbit", label: "天宫二号绕地球的匀速圆周运动" },
            { page: 36, x: 70, y: 54, w: 18, h: 14, demo: "circular", label: "图6.3-1 加速度与速度方向的关系" }
          ]
        },
        {
          title: "4 生活中的圆周运动", start: 40, end: 47,
          text: "分析火车转弯、汽车过拱桥等实例中向心力的实际来源，理解离心现象。",
          formula: "Fₙ = mv²/r",
          spots: [
            { page: 40, x: 65, y: 15, w: 20, h: 14, demo: "circular", label: "火车弯道问题情境" },
            { page: 40, x: 68, y: 33, w: 21, h: 13, demo: "circular", label: "图6.4-2 火车轮缘受力" },
            { page: 40, x: 68, y: 63, w: 21, h: 16, demo: "circular", label: "图6.4-3 重力与支持力的合力" }
          ]
        }
      ]
    },
    {
      no: "第七章", title: "万有引力与宇宙航行", introPage: 48,
      lead: "从开普勒行星运动定律到万有引力定律，理解天体运动规律、宇宙速度与相对论时空观。",
      sections: [
        {
          title: "1 行星的运动", start: 49, end: 53,
          text: "开普勒三定律描述行星绕太阳运动的轨道、面积与周期规律。",
          formula: "a³/T² = k",
          spots: [
            { page: 49, x: 67, y: 32, w: 18, h: 16, demo: "orbit", label: "行星绕太阳运行的轨道" }
          ]
        },
        {
          title: "2 万有引力定律", start: 54, end: 59,
          text: "任意两个质点间的引力与质量乘积成正比、与距离平方成反比。",
          formula: "F = Gm₁m₂/r²",
          spots: [
            { page: 54, x: 67, y: 17, w: 18, h: 14, demo: "orbit", label: "太阳与行星间的引力" }
          ]
        },
        {
          title: "3 万有引力理论的成就", start: 60, end: 63,
          text: "利用万有引力定律可以“称量”地球质量，并预测未知天体。",
          formula: "M = gR²/G",
          spots: [
            { page: 60, x: 63, y: 17, w: 20, h: 14, demo: "orbit", label: "“称量”地球的质量" }
          ]
        },
        {
          title: "4 宇宙航行", start: 64, end: 69,
          text: "万有引力提供向心力，由此求出第一宇宙速度与卫星运行规律。",
          formula: "v₁ = √(GM/R) ≈ 7.9 km/s",
          spots: [
            { page: 64, x: 62, y: 18, w: 20, h: 17, demo: "orbit", label: "牛顿高山抛体与人造卫星" }
          ]
        },
        {
          title: "5 相对论时空观与牛顿力学的局限性", start: 70, end: 77,
          text: "光速不变与相对性原理改变了经典时空观；牛顿力学适用于低速、宏观情形。",
          formula: "c = 3.0×10⁸ m/s",
          spots: [
            { page: 70, x: 65, y: 17, w: 18, h: 14, demo: "uniform", label: "相对运动与光速不变的问题情境" }
          ]
        }
      ]
    },
    {
      no: "第八章", title: "机械能守恒定律", introPage: 78,
      lead: "从功和功率出发，学习重力势能、动能定理与机械能守恒定律，并完成验证实验。",
      sections: [
        {
          title: "1 功与功率", start: 79, end: 83,
          text: "恒力做功等于力、位移与二者夹角余弦的乘积；功率描述做功快慢。",
          formula: "W = Flcosα　P = W/t",
          spots: [
            { page: 79, x: 58, y: 30, w: 25, h: 17, demo: "energy", label: "马拉雪橇做功的问题情境" },
            { page: 79, x: 40, y: 75, w: 45, h: 10, demo: "energy", label: "图8.1-1 力与位移成角度时的功" }
          ]
        },
        {
          title: "2 重力势能", start: 84, end: 88,
          text: "重力做功与路径无关，只由初末位置高度差决定；重力势能具有相对性。",
          formula: "Eₚ = mgh　W_G = mgh₁ − mgh₂",
          spots: [
            { page: 84, x: 62, y: 20, w: 22, h: 16, demo: "energy", label: "重力势能的问题情境" },
            { page: 84, x: 17, y: 75, w: 48, h: 13, demo: "energy", label: "图8.2-1 重力做的功" }
          ]
        },
        {
          title: "3 动能和动能定理", start: 89, end: 93,
          text: "合力对物体做的功等于物体动能的变化量。",
          formula: "W合 = ½mv₂² − ½mv₁²",
          spots: [
            { page: 89, x: 58, y: 20, w: 32, h: 18, demo: "energy", label: "炮弹动能的问题情境" },
            { page: 89, x: 47, y: 62, w: 33, h: 8, demo: "energy", label: "图8.3-1 恒力作用下的运动" }
          ]
        },
        {
          title: "4 机械能守恒定律", start: 94, end: 99,
          text: "在只有重力或弹力做功的系统内，动能与势能相互转化，机械能总量不变。",
          formula: "Eₖ₁ + Eₚ₁ = Eₖ₂ + Eₚ₂",
          spots: [
            { page: 94, x: 53, y: 24, w: 35, h: 9, demo: "energy", label: "伽利略斜面实验示意图" }
          ]
        },
        {
          title: "5 实验：验证机械能守恒定律", start: 100, end: 106,
          text: "通过测量物体的质量、高度与速度，比较重力势能减少量与动能增加量。",
          formula: "mgh ≈ ½mv²",
          spots: [
            { page: 100, x: 68, y: 44, w: 21, h: 13, demo: "energy", label: "图8.5-1 斜面实验的受力分析" }
          ]
        }
      ]
    }
  ];

  // 第五章全部图画改用 ch5-replica.js 生成的原图复刻热点（按页范围归入各节）。
  // 这会同时移除第 7 页原先的通用 circular/projectile 动画热点。
  var ch5Spots = window.CH5_SPOTS || [];
  if (ch5Spots.length) {
    CHAPTERS[0].sections.forEach(function (s) {
      s.spots = ch5Spots.filter(function (sp) { return sp.page >= s.start && sp.page <= s.end; });
    });
  }

  window.EBOOK_CHAPTERS = CHAPTERS;

  // 让必修第二册的章节标题与教材 PDF 逐节一致，并附带原页信息。
  var b2 = null;
  window.TEXTBOOKS.forEach(function (b) { if (b.id === "b2") b2 = b; });
  if (!b2) return;

  b2.chapters = CHAPTERS.map(function (c) {
    return {
      no: c.no,
      title: c.title,
      lead: c.lead,
      ebook: true,
      introPage: c.introPage,
      topics: c.sections.map(function (s) {
        return {
          title: s.title,
          text: s.text,
          formula: s.formula,
          demo: s.spots.length ? s.spots[0].demo : "fig544-horizontal",
          pdf: { start: s.start, end: s.end }
        };
      }).concat(c.no === "第五章" ? [{
        title: "章首字母：投篮与曲线运动",
        text: "篮球投出后沿曲线运动。章首大图可打开投篮抛物线动画，调节初速度与抛射角。",
        formula: "x = v₀cosθ·t　y = v₀sinθ·t − ½gt²",
        demo: "ch06-basket",
        pdf: { start: 6, end: 6 }
      }] : [])
    };
  });
})();
