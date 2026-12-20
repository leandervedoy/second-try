import { Pressable, Text, View } from "react-native";

import { cn } from "@/lib/utils";

export function Chips<T extends string>({ options, value, onChange }: { options: readonly T[]; value: T; onChange: (v: T) => void }) {
  return (
    <View className="flex-row flex-wrap gap-stack">
      {options.map((o) => (
        <Pressable
          key={o}
          accessibilityRole="button"
          accessibilityState={{ selected: o === value }}
          onPress={() => onChange(o)}
          className={cn("min-h-[44px] min-w-[44px] items-center justify-center rounded-full px-4", o === value ? "bg-primary" : "bg-tint active:opacity-70")}
        >
          <Text className={cn("text-[15px] font-semibold", o === value ? "text-primary-foreground" : "text-tint-foreground")}>{o}</Text>
        </Pressable>
      ))}
    </View>
  );
}
