"""Fixed, reviewed-style copy. No LLM. Appearance only."""

DISCLAIMER = (
    "本服务是肤况外观观察，只描述这次照片里能看见的东西。"
    "不是医疗诊断，不能替代就医，也不判断病因。"
)

ADULT_ONLY = "仅供 18 岁以上知情同意的内测使用。"

CLINIC_NOTE = {
    "title": "什么情况建议就医",
    "body": (
        "请按你自己的实际症状判断，不由这次观察或任何分数触发。"
        "例如：皮损范围扩大、疼痛或囊肿、破溃流水、一颗痣在短期内明显变化、"
        "或困扰持续加重。报告没标出某项，不表示没有问题。"
    ),
}

EDUCATION = [
    {
        "id": "oil_water",
        "title": "水油平衡（科普，非本次结果）",
        "body": (
            "脸上的油光、干感会随光线、清洁、环境和拍照距离变化。"
            "照片里的油光不等于皮脂分泌量或含水量，本次不做水油检测。"
        ),
    },
    {
        "id": "barrier",
        "title": "皮肤屏障（科普，非本次结果）",
        "body": (
            "屏障是角质层的保护功能，需要专业评估才能讨论是否受损。"
            "照片里的粗糙或紧绷感不能等同于屏障受损，本次不做屏障检测。"
        ),
    },
]

# Care lines stay general. Do not recommend actives by grade.
GENERAL_CARE = "日常用温和清洁和保湿、白天防晒，是一般护肤做法。本次不根据照片推荐特定功效成分。"

CARDS = {
    "pore_visibility": {
        "title": "毛孔可见度",
        "limits": "距离、对焦、光线方向和美颜都会改变毛孔是否容易被看见。没有可用字段时不做数量或粗细分级。",
        "care": GENERAL_CARE,
        "mock_observed": "样稿：鼻翼与两颊区域能看到毛孔状的细小凹陷与点状反光。这只描述可见程度，不是毛孔计数。",
        "mock_missing_reason": "样稿演示缺失：没有可用的毛孔字段时写「本次无法判断」，不用 0 填补。",
    },
    "texture_visibility": {
        "title": "纹理可见度",
        "limits": "表情、对焦和压缩会改变细纹或表面起伏是否容易被看见。看见纹理不等于光老化程度。",
        "care": GENERAL_CARE,
        "mock_observed": "样稿：额部与眼周在照片里能看到浅表起伏。这只描述这次画面里是否看得见纹理。",
        "mock_missing_reason": "样稿演示缺失：没有经过验证的纹理字段。",
    },
    "local_uneven_tone": {
        "title": "局部色泽不均",
        "limits": "白平衡、阴影和妆容会造成假的深浅差。没有定位字段就不标位置。",
        "care": GENERAL_CARE,
        "mock_observed": "样稿：两颊在照片里能看到深浅不完全一致的色泽。这只描述外观，不判断色斑类型或成因。",
        "mock_missing_reason": "样稿演示缺失：公开接口未经验收对应到「色泽不均」时无法判断。",
    },
    "local_redness": {
        "title": "局部泛红",
        "limits": "灯光色温、运动后和压迫都可能让面部发红。看见泛红不等于敏感；没看见也不能排除。",
        "care": GENERAL_CARE,
        "mock_observed": "样稿：面中区域在照片里能看到相对偏红的外观。这只描述这次画面，不判断炎症或敏感。",
        "mock_missing_reason": "样稿演示缺失：没有可用的泛红/红区字段。",
    },
}

CANDIDATE_ORDER = [
    "pore_visibility",
    "texture_visibility",
    "local_uneven_tone",
    "local_redness",
]
