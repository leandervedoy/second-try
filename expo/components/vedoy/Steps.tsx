import { SymbolView } from "expo-symbols";
import { Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { useEntrance } from "@/lib/motion";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

export type Step = { icon: Parameters<typeof symbolProps>[0]; title: string; body: string };

/** A short "how it works" list: a pale green disc with a symbol, a title and one line. Rises in on the screen's first visit. */
export function Steps({ steps, screen }: { steps: readonly Step[]; screen: string }) {
  const colors = useThemeColors();
  const enter = useEntrance(screen);
  return (
    <View className="gap-inset">
      {steps.map((step, i) => (
        <Animated.View key={step.title} entering={enter(i)}>
          <View className="flex-row items-center gap-item">
            <View className="h-[44px] w-[44px] items-center justify-center rounded-full bg-tint">
              <SymbolView {...symbolProps(step.icon)} size={22} tintColor={colors.primary} />
            </View>
            <View className="flex-1">
              <Text className="text-[17px] font-semibold text-foreground">{step.title}</Text>
              <Text className="text-[15px] text-muted-foreground">{step.body}</Text>
            </View>
          </View>
        </Animated.View>
      ))}
    </View>
  );
}
