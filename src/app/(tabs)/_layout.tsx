import { NativeTabs } from "expo-router/unstable-native-tabs";
import { useColorScheme } from "nativewind";

export default function TabsLayout() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";

  return (
    <NativeTabs
      tintColor="#f59e0b"
      iconColor={{
        default: isDark ? "#71717a" : "#9ca3af",
        selected: "#f59e0b",
      }}
      backgroundColor={isDark ? "#171717" : "#ffffff"}
      labelStyle={{
        default: { fontFamily: "league_medium" },
        selected: { fontFamily: "league_semi_bold" },
      }}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="house.fill" md="home_work" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="queue">
        <NativeTabs.Trigger.Label>Inspections</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="checklist" md="assignment" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.crop.circle.fill" md="person" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
