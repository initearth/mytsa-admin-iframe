<?php
declare(strict_types=1);

namespace Initearth\ThinkResponse\support;

use ReflectionClass;
use Throwable;

/**
 * 枚举增强能力：名称/值列表、选择器数组、成员描述（语言包）
 */
trait EnumEnhance
{
    /**
     * 全部成员名
     *
     * @return string[]
     */
    public static function names(): array
    {
        return array_map(static fn (self $case): string => $case->name, self::cases());
    }

    /**
     * 全部成员值
     *
     * @return list<int|string>
     */
    public static function values(): array
    {
        return array_map(static fn (self $case): int|string => $case->value, self::cases());
    }

    public static function hasValue(int|string $value): bool
    {
        try {
            self::from($value);
            return true;
        } catch (\ValueError) {
            return false;
        }
    }

    /**
     * 列表结构：[['name' => ..., 'value' => ..., 'desc' => ...], ...]
     */
    public static function toArray(): array
    {
        return array_map(static fn (self $case): array => [
            'name'  => $case->name,
            'value' => $case->value,
            'desc'  => $case->desc(),
        ], self::cases());
    }

    /**
     * 选择器结构：[value => name]
     */
    public static function toSelectArray(): array
    {
        $result = [];
        foreach (self::cases() as $case) {
            $result[$case->value] = $case->name;
        }
        return $result;
    }

    /**
     * 当前成员是否等于指定成员/值
     */
    public function is(self|int|string $other): bool
    {
        if ($other instanceof self) {
            return $this === $other;
        }
        return $this->value === $other;
    }

    /**
     * 当前成员是否在指定成员/值集合内
     */
    public function in(self|int|string ...$others): bool
    {
        foreach ($others as $other) {
            if ($this->is($other)) {
                return true;
            }
        }
        return false;
    }

    /**
     * 成员描述：优先语言包（键名 = 枚举短类名 . '.' . 成员名），否则取内置兜底文案
     */
    public function desc(): string
    {
        $key = (new ReflectionClass(static::class))->getShortName() . '.' . $this->name;
        try {
            $lang = \think\facade\Lang::get($key);
            if (null !== $lang && $lang !== $key) {
                return (string) $lang;
            }
        } catch (Throwable) {
            // 应用上下文不可用（如裸 PHP 测试环境）时走兜底
        }
        return $this->fallbackDesc();
    }

    protected function fallbackDesc(): string
    {
        return $this->name;
    }
}
