import { Stack, useLocalSearchParams } from "expo-router";
import { ScrollView, Text } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { readable } from "@/lib/layout";
import { useEntrance } from "@/lib/motion";
import { POLICIES } from "@/lib/policies";

export default function PolicyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const policy = POLICIES.find((p) => p.id === id) ?? POLICIES[0];
  const enter = useEntrance(`policy-${policy.id}`);
  return (
    <ScrollView className="bg-background" contentContainerStyle={{ ...readable, padding: 20, gap: 12, paddingBottom: insets.bottom + 32 }}>
      <Stack.Screen options={{ title: policy.title }} />
      {policy.sections.map(([title, body], i) => (
        <Animated.View key={title} entering={enter(i)}>
          <Text className="pb-item text-[17px] text-foreground" style={{ lineHeight: 24 }}>
            <Text className="font-displaysemi text-tint-foreground">{title}{"\n"}</Text>
            {body}
          </Text>
        </Animated.View>
      ))}
    </ScrollView>
  );
}
