import { Pressable, View, type PressableProps } from "react-native";
import Animated from "react-native-reanimated";

import { usePressScale } from "@/lib/press";
import { cn } from "@/lib/utils";

import { Text } from "./Text";

interface ButtonProps extends PressableProps {
  // Use tinted for secondary actions, not outline.
  variant?: "default" | "tinted" | "ghost";
  children: string;
}

// The Pressable carries the caller's size and the hit area; the fill sits on an inner view so it can dip when pressed.
const fillStyles = "flex-1 items-center justify-center rounded-control px-4 py-3";

const variantStyles = {
  default: "bg-primary",
  tinted: "bg-tint",
  ghost: "",
};

const textVariantStyles = {
  default: "font-semibold text-primary-foreground",
  tinted: "font-semibold text-tint-foreground",
  ghost: "text-primary",
};

export function Button({ variant = "default", children, className, onPressIn, onPressOut, disabled, ...props }: ButtonProps) {
  const press = usePressScale();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      className={cn("min-h-[44px] rounded-control active:opacity-90", variant === "ghost" && "active:bg-secondary", disabled && "opacity-60", className)}
      onPressIn={(e) => {
        press.handlers.onPressIn();
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        press.handlers.onPressOut();
        onPressOut?.(e);
      }}
      {...props}
    >
      <Animated.View style={[{ flexGrow: 1 }, press.style]}>
        <View className={cn(fillStyles, variantStyles[variant])}>
          <Text className={textVariantStyles[variant]}>{children}</Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}
