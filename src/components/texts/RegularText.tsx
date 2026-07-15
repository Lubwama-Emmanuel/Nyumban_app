import { Text, type TextProps } from "react-native";

export function RegularText({ className = "", ...props }: TextProps) {
  return (
    <Text
      className={`font-league_regular text-neutral-900 dark:text-neutral-100 ${className}`}
      {...props}
    />
  );
}
