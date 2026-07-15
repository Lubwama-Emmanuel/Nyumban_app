import { Text, type TextProps } from "react-native";

export function LightText({ className = "", ...props }: TextProps) {
  return (
    <Text
      className={`font-league_light text-neutral-900 dark:text-neutral-100 ${className}`}
      {...props}
    />
  );
}
