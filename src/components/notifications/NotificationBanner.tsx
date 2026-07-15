import { SemiBoldText } from "@/components/texts/SemiBoldText";
import { useNotificationStore, type NotificationType } from "@/lib/notifications/store";
import { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const typeConfig: Record<NotificationType, { glyph: string; color: string }> = {
  error: { glyph: "!", color: "#dc2626" },
  success: { glyph: "✓", color: "#16a34a" },
  info: { glyph: "i", color: "#f59e0b" },
};

export default function NotificationBanner() {
  const visible = useNotificationStore((s) => s.visible);
  const message = useNotificationStore((s) => s.message);
  const type = useNotificationStore((s) => s.type);
  const hide = useNotificationStore((s) => s.hide);
  const { top } = useSafeAreaInsets();

  const translateY = useSharedValue(-100);

  useEffect(() => {
    if (!visible) return;

    translateY.value = withTiming(0, { duration: 300 });

    const timer = setTimeout(() => {
      translateY.value = withTiming(-100, { duration: 200 }, (finished) => {
        if (finished) {
          runOnJS(hide)();
        }
      });
    }, 2500);

    return () => clearTimeout(timer);
  }, [visible, hide, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  if (!visible) return null;

  const config = typeConfig[type];

  return (
    <Animated.View
      style={[{ marginTop: top, zIndex: 1000 }, animatedStyle]}
      className="absolute inset-x-4 top-0"
    >
      <Pressable
        onPress={hide}
        className="flex-row items-center gap-3 rounded-2xl border-[0.5px] border-black/10 bg-white px-4 py-3 dark:border-white/10 dark:bg-neutral-800"
        style={{
          shadowColor: "#000",
          shadowOpacity: 0.15,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
          elevation: 6,
        }}
      >
        <View
          className="h-8 w-8 items-center justify-center rounded-full"
          style={{ backgroundColor: `${config.color}33` }}
        >
          <Text style={{ color: config.color, fontWeight: "700" }}>{config.glyph}</Text>
        </View>
        <SemiBoldText className="flex-1 text-base">{message}</SemiBoldText>
      </Pressable>
    </Animated.View>
  );
}
