<?php
// +----------------------------------------------------------------------
// | think-response 中文语言包（键名 = 枚举短类名.成员名）
// +----------------------------------------------------------------------
return [
    'ResponseCodeEnum.SUCCESS'               => '成功',
    'ResponseCodeEnum.ERROR'                 => '失败',
    'ResponseCodeEnum.SERVICE_LOGIN_SUCCESS' => '登录成功',
    'ResponseCodeEnum.SERVICE_LOGIN_ERROR'   => '账号或密码错误',
    'ResponseCodeEnum.CLIENT_PARAM_ERROR'    => '请求参数错误',
    'ResponseCodeEnum.CLIENT_VALIDATE_ERROR' => '数据校验失败',
    'ResponseCodeEnum.CLIENT_TOKEN_MISSING'  => '缺少认证令牌',
    'ResponseCodeEnum.CLIENT_TOKEN_EXPIRED'  => '认证令牌已过期',
    'ResponseCodeEnum.CLIENT_TOKEN_INVALID'  => '认证令牌无效',
    'ResponseCodeEnum.CLIENT_FORBIDDEN'      => '禁止访问该资源',
    'ResponseCodeEnum.CLIENT_NOT_FOUND'      => '请求的资源不存在',
    'ResponseCodeEnum.SERVER_ERROR'          => '服务器内部错误',

    'TokenErrorEnum.TOKEN_MISSING' => '缺少认证令牌',
    'TokenErrorEnum.TOKEN_EXPIRED' => '认证令牌已过期',
    'TokenErrorEnum.TOKEN_INVALID' => '认证令牌无效',

    'HttpStatusCodeEnum.OK'                  => '成功',
    'HttpStatusCodeEnum.CREATED'             => '已创建',
    'HttpStatusCodeEnum.BAD_REQUEST'         => '请求错误',
    'HttpStatusCodeEnum.UNAUTHORIZED'        => '未授权',
    'HttpStatusCodeEnum.FORBIDDEN'           => '禁止访问',
    'HttpStatusCodeEnum.NOT_FOUND'           => '资源不存在',
    'HttpStatusCodeEnum.UNPROCESSABLE'       => '参数校验失败',
    'HttpStatusCodeEnum.INTERNAL_ERROR'      => '服务器内部错误',
];
