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
      who: "这台手机上的网页",
      purpose: "在浏览器里看这张正脸照片的外观。照片留在本机，不上传。",
      retain: "报告只在当前页面。关掉即消失。不写 localStorage。",
      withdraw: "关掉这个标签页即结束。没有账号，没有回看。",
    },
    {
      who: "旷视 Face++（未启用）",
      purpose: "以后若接通，才会把照片发给对方。现在不会发送。",
      retain: "未发送。若以后启用，会单独说明对方是否留存。",
      withdraw: "现在没有第三方处理。",
    },
  ],
  also_check: [
    "示例报告是固定文案，用来看版式，不是对你这张脸的分析。",
    "本页不把原图写入 localStorage。",
  ],
  pipL_note:
    "人脸照片属于敏感个人信息。这次观察在你的手机浏览器里完成，照片不上传。若以后要把照片发给服务器或 Face++，会单独再告知。",
};

export function staticReport(quality?: QualityReading): Report {
  return {
    mode: "mock",
    version: "0.2.0-example",
    disclaimer:
      "只描述这张照片里能看见的外观。不是医疗诊断，不能替代就医，也不判断病因。",
    adult_only: "仅供 18 岁以上使用。",
    session_only: true,
    stores_original_image: false,
    summary: "这是示例报告，用来看版式。四项结果不是对你这张脸的分析。",
    care: CARE,
    capture: {
      width: quality?.trackWidth ?? 640,
      height: quality?.trackHeight ?? 480,
      face_width_px: quality?.faceWidthPx ?? null,
      quality_ok: quality?.ok ?? true,
      quality_notes: quality?.notes ?? ["示例：未使用你的照片"],
    },
    cards: [
      {
        id: "pore_visibility",
        title: "毛孔",
        region: "鼻翼、两颊",
        status: "observed",
        visibility: "mid",
        seen: "示例：鼻翼附近能看到毛孔状的细小凹陷。",
        limits: "距离、对焦、侧光和美颜都会改变毛孔好不好看见。",
      },
      {
        id: "texture_visibility",
        title: "纹理",
        region: "两颊",
        status: "observed",
        visibility: "low",
        seen: "示例：两颊看起来比较平，浅表起伏不明显。",
        limits: "表情、对焦和压缩会改变表面起伏好不好看见。",
      },
      {
        id: "local_uneven_tone",
        title: "色泽",
        region: "两颊对照",
        status: "cannot_judge",
        visibility: null,
        seen: "本次无法判断",
        limits: "示例演示：光线不均匀时不判断色泽。",
      },
      {
        id: "local_redness",
        title: "泛红",
        region: "面中、两颊",
        status: "observed",
        visibility: "mid",
        seen: "示例：面中相对额头略偏红。",
        limits: "灯光色温、刚运动完都可能让脸发红。",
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
    provider: "example",
    provider_note: "示例报告，不是对你这张脸的分析。",
  };
}
