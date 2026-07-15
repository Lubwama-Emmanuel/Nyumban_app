import { Text, type TextProps } from "react-native";

export function MediumText({ className = "", ...props }: TextProps) {
  return (
    <Text
      className={`font-league_medium text-neutral-900 dark:text-neutral-100 ${className}`}
      {...props}
    />
  );
}
