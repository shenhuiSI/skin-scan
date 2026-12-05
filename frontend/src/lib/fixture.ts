import type { PrivacyDoc, QualityReading, Report } from "../types";

const CARE =
  "日常用温和清洁和保湿、白天防晒，是一般护肤做法。本次不根据照片推荐特定功效成分。";

export const STATIC_PRIVACY: PrivacyDoc = {
  title: "这次会怎么处理你的脸部照片",
  adult_only: true,
  session_only_report: true,
  stores_original_image: false,
  sends_to_facepp_now: false,
  items: [
    {
      who: "当前网页（样稿）",
      purpose: "在你的手机浏览器里生成本次外观观察。照片留在本机，不上传到服务器。",
      retain: "报告只在当前页面。关掉页面即消失。不写 localStorage。",
      withdraw: "关掉这个标签页即结束。没有账号，没有回看链接。",
    },
    {
      who: "旷视 Face++（第三方）",
      purpose: "皮肤分析 API。当前样稿不会把照片发给对方。",
      retain: "对方是否留存、是否用于训练，必须在实测前书面确认。",
      withdraw: "当前未发送，因此没有第三方撤回问题。",
    },
  ],
  also_check: [
    "样稿报告是固定文案，不是对你这张脸的实测分析。",
    "本页不主动把原图写入 localStorage。",
  ],
  pipL_note:
    "人脸照片属于敏感个人信息。当前样稿在设备本地处理。若以后把照片发给服务器或 Face++，会单独再告知，并应做个人信息保护影响评估。",
};

export function staticReport(quality?: QualityReading): Report {
  return {
    mode: "mock",
    version: "0.1.0-mock",
    disclaimer:
      "本服务是肤况外观观察，只描述这次照片里能看见的东西。不是医疗诊断，不能替代就医，也不判断病因。",
    adult_only: "仅供 18 岁以上知情同意的内测使用。",
    session_only: true,
    stores_original_image: false,
    capture: {
      width: quality?.trackWidth ?? 640,
      height: quality?.trackHeight ?? 480,
      face_width_px: quality?.faceWidthPx ?? null,
      quality_ok: quality?.ok ?? true,
      quality_notes: quality?.notes ?? ["网页样稿：照片未离开这台设备"],
    },
    cards: [
      {
        id: "pore_visibility",
        title: "毛孔可见度",
        status: "observed",
        seen: "样稿：鼻翼与两颊区域能看到毛孔状的细小凹陷与点状反光。这只描述可见程度，不是毛孔计数。",
        limits: "距离、对焦、光线方向和美颜都会改变毛孔是否容易被看见。没有可用字段时不做数量或粗细分级。",
        care: CARE,
      },
      {
        id: "texture_visibility",
        title: "纹理可见度",
        status: "observed",
        seen: "样稿：额部与眼周在照片里能看到浅表起伏。这只描述这次画面里是否看得见纹理。",
        limits: "表情、对焦和压缩会改变细纹或表面起伏是否容易被看见。看见纹理不等于光老化程度。",
        care: CARE,
      },
      {
        id: "local_uneven_tone",
        title: "局部色泽不均",
        status: "cannot_judge",
        seen: "本次无法判断",
        limits:
          "样稿演示缺失：公开接口未经验收对应到「色泽不均」时无法判断。 白平衡、阴影和妆容会造成假的深浅差。没有定位字段就不标位置。",
        care: CARE,
      },
      {
        id: "local_redness",
        title: "局部泛红",
        status: "observed",
        seen: "样稿：面中区域在照片里能看到相对偏红的外观。这只描述这次画面，不判断炎症或敏感。",
        limits: "灯光色温、运动后和压迫都可能让面部发红。看见泛红不等于敏感；没看见也不能排除。",
        care: CARE,
      },
    ],
    education: [
      {
        id: "oil_water",
        title: "水油平衡（科普，非本次结果）",
        body: "脸上的油光、干感会随光线、清洁、环境和拍照距离变化。照片里的油光不等于皮脂分泌量或含水量，本次不做水油检测。",
      },
      {
        id: "barrier",
        title: "皮肤屏障（科普，非本次结果）",
        body: "屏障是角质层的保护功能，需要专业评估才能讨论是否受损。照片里的粗糙或紧绷感不能等同于屏障受损，本次不做屏障检测。",
      },
    ],
    clinic: {
      title: "什么情况建议就医",
      body: "请按你自己的实际症状判断，不由这次观察或任何分数触发。例如：皮损范围扩大、疼痛或囊肿、破溃流水、一颗痣在短期内明显变化、或困扰持续加重。报告没标出某项，不表示没有问题。",
    },
    privacy_summary: { sends_to_facepp_now: false, session_only_report: true },
    provider: "mock-local",
    provider_note: "网页样稿：报告在浏览器内生成，照片未上传。",
  };
}
