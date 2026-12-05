/** Fixed appearance copy. No LLM. No disease names. No ingredient recs by grade. */

export const DISCLAIMER =
  "只描述这张照片里能看见的外观。不是医疗诊断，不能替代就医，也不判断病因。";

export const ADULT_ONLY = "仅供 18 岁以上使用。";

export const CARE =
  "日常用温和清洁和保湿，白天做好防晒。这是一般护肤做法，不根据这张照片推荐特定功效成分。";

export const CLINIC = {
  title: "什么情况建议就医",
  body: "按你自己的实际症状判断，不由这次观察触发。例如皮损在扩大、疼痛或囊肿、破溃流水、一颗痣短期内明显变化，或困扰持续加重。报告没写出某项，不表示没有问题。",
};

export const EDUCATION = [
  {
    id: "oil_water",
    title: "水油",
    body: "照片里的油光或干感会随光线、清洁和距离变化，不等于皮脂分泌量或含水量。这次不做水油检测。",
  },
  {
    id: "barrier",
    title: "屏障",
    body: "屏障是角质层的保护功能，照片里的粗糙或紧绷不能等同于屏障是否受损。这次不做屏障检测。",
  },
];

export type Grade = "cannot_judge" | "low" | "mid" | "high";

type CardCopy = {
  title: string;
  region: string;
  limits: string;
  seen: Record<Exclude<Grade, "cannot_judge">, string>;
  unclear: Record<string, string>;
};

export const CARDS: Record<string, CardCopy> = {
  pore_visibility: {
    title: "毛孔",
    region: "鼻翼、两颊",
    limits: "距离、对焦、侧光和美颜都会改变毛孔好不好看见。这里只看可见程度，不是在数毛孔、也不是在量粗细。",
    seen: {
      low: "这张照片里，鼻翼和两颊的毛孔不明显。",
      mid: "鼻翼附近能看到毛孔状的细小凹陷。这只说明这张图里好不好看见，不是毛孔计数。",
      high: "鼻翼与两颊的毛孔比较容易看见。光线方向也会让它显得更明显。",
    },
    unclear: {
      small: "脸在画面里太小，看不清毛孔。靠近一点再拍。",
      blur: "这张照片不够清楚，不敢判断毛孔。停稳、关掉美颜再拍。",
      skin: "能用来看皮肤的区域不够，无法判断毛孔。",
      face: "没有稳定的正脸区域，无法判断毛孔。",
      default: "这次条件不够，无法判断毛孔。",
    },
  },
  texture_visibility: {
    title: "纹理",
    region: "两颊",
    limits: "表情、对焦和压缩会改变表面起伏好不好看见。看见纹理不等于光老化程度。",
    seen: {
      low: "两颊在这张照片里看起来比较平，浅表起伏不明显。",
      mid: "两颊能看到一些浅表起伏。这只描述这张画面，不是在评年龄。",
      high: "两颊的表面起伏比较容易看见。近拍和对焦都会放大这种感觉。",
    },
    unclear: {
      small: "脸部细节不够，无法判断纹理。",
      blur: "画面偏糊，纹理和失焦会混在一起。",
      skin: "能用来看皮肤的区域不够，无法判断纹理。",
      face: "没有稳定的正脸区域，无法判断纹理。",
      default: "这次条件不够，无法判断纹理。",
    },
  },
  local_uneven_tone: {
    title: "色泽",
    region: "两颊对照",
    limits: "白平衡、阴影和妆容会造成假的深浅差。没有可靠对照时不标位置。",
    seen: {
      low: "两颊在这张照片里的深浅比较接近。",
      mid: "两颊之间能看到一些深浅差。这只是这张图的外观，不判断斑的类型。",
      high: "两颊或面中的色泽差比较明显。侧光也会造成类似效果。",
    },
    unclear: {
      light: "左右光线差比较大，色泽容易被阴阳脸带偏，这次不判断。",
      blur: "画面条件不够，无法判断色泽是否均匀。",
      skin: "能用来看皮肤的区域不够，无法判断色泽。",
      face: "没有稳定的正脸区域，无法判断色泽。",
      default: "这次条件不够，无法判断色泽。",
    },
  },
  local_redness: {
    title: "泛红",
    region: "面中、两颊",
    limits: "灯光色温、刚运动完、压迫皮肤都可能让脸发红。看见偏红不等于敏感；没看见也不能排除。",
    seen: {
      low: "这张照片里，面中没有明显比额头更红。",
      mid: "面中相对额头略偏红。这只描述这张图，不判断炎症。",
      high: "面中或两颊相对偏红，比较容易看见。暖光也会让整张脸偏红。",
    },
    unclear: {
      light: "整张照片色温偏暖或偏冷，局部泛红容易看走眼，这次不判断。",
      blur: "画面条件不够，无法判断泛红。",
      skin: "能用来看皮肤的区域不够，无法判断泛红。",
      face: "没有稳定的正脸区域，无法判断泛红。",
      default: "这次条件不够，无法判断泛红。",
    },
  },
};

export const ORDER = [
  "pore_visibility",
  "texture_visibility",
  "local_uneven_tone",
  "local_redness",
] as const;
