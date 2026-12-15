<?php

declare(strict_types=1);

// 由 `php think vendor:publish` 发布到宿主项目的 config/think_response.php；未发布时由包内兜底加载。
return [

    /*
    |--------------------------------------------------------------------------
    | 业务码枚举与语言包
    |--------------------------------------------------------------------------
    | enum       ：业务码枚举类或枚举类数组，需为 BackedEnum，按顺序查找消息
    |             例如 App\Enums\ResponseCode::class 或 [App\Enums\ResponseCode::class, JwtErrorCode::class]
    | 语言包分组由请求级 ResponseContext 提供，默认 enums
    | code_policy：业务码策略，strict（默认）直接抛异常，coerce 归一化到本意图默认码
    | enum_output：data/error 中枚举实例的输出策略，默认 value
    |              value：输出 backing value
    |              description：输出描述文案
    |              label_value：输出 ['label' => 描述, 'value' => backing value]
    | template_path：跳转页模板根目录，留空使用包内置 src/tpl 目录
    */
    'enum'          => null,
    'code_policy'   => 'strict',
    'enum_output'   => 'value',
    'template_path' => '',

    /*
    |--------------------------------------------------------------------------
    | 业务码对应的消息
    |--------------------------------------------------------------------------
    | 未指定 message 时按以下优先级读取：
    | 1. 调用时显式传入的 message
    | 2. 请求级语言包中的消息（见 ResponseContext）
    | 3. 此处配置的消息
    | 4. 枚举实现的 DescribedEnum::responseDescription()
    | 5. 内置 HTTP 状态码描述或 default_message 兜底
    | 本节点为唯一来源，配置中给出 messages 时完整替换默认规则。
    */
    'messages' => [
        200 => '操作成功',
        500 => '操作失败',
    ],

    /*
    |--------------------------------------------------------------------------
    | 默认消息
    |--------------------------------------------------------------------------
    | 业务码和 HTTP 状态码都找不到对应消息时使用
    | 本节点为唯一来源，配置中给出 default_message 时完整替换默认规则。
    */
    'default_message' => [
        'success' => '操作成功',
        'error'   => '请求处理失败',
        'fail'    => '操作失败',
    ],

    /*
    |--------------------------------------------------------------------------
    | 异常响应
    |--------------------------------------------------------------------------
    | enable   ：是否启用内置异常处理器，默认 false（安装不改变宿主行为）；
    |           显式开启后接管默认处理器，见 README「启用指引」
    | handler  ：接管策略，auto（默认）仅在宿主未自定义处理器时接管并告警，
    |           replace 始终接管并覆盖宿主绑定，skip 完全不接管
    | json_mode：negotiate（默认）按 Accept/AJAX/JSON 请求体协商，always 全部返回 JSON，never 交还框架
    | debug    ：是否允许异常原始消息进入响应，null 表示跟随 app.debug
    | map      ：异常类 => [code, message, expose, error, headers, options]
    |            code    ：业务码（int 或 BackedEnum），前三位同时决定 HTTP 状态码
    |            message ：对外显示的消息
    |            expose  ：是否用异常自身消息覆盖 message（默认 false）
    |            error   ：覆盖 error 字段
    |            headers ：附加响应头
    |            options ：传递给 ThinkResponse::options()
    | 映射按继承距离匹配；本节点为唯一来源，配置中给出 map 时完整替换默认规则。
    */
    'exception' => [
        'enable'   => false,
        'handler'  => 'auto',
        'json_mode' => 'negotiate',
        'debug'    => null,
        'map'      => [
            \think\exception\ValidateException::class         => [
                'code'    => 422,
                'message' => '验证失败',
                'expose'  => false,
            ],
            \think\db\exception\ModelNotFoundException::class => [
                'code'    => 404,
                'message' => '数据不存在',
                'expose'  => false,
            ],
            \think\db\exception\DataNotFoundException::class  => [
                'code'    => 404,
                'message' => '数据不存在',
                'expose'  => false,
            ],
        ],
    ],
];
