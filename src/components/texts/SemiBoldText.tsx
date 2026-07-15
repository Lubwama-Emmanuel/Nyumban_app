import { Text, type TextProps } from "react-native";

export function SemiBoldText({ className = "", ...props }: TextProps) {
  return (
    <Text
      className={`font-league_semi_bold text-neutral-900 dark:text-neutral-100 ${className}`}
      {...props}
    />
  );
}
