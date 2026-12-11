import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ColorValue } from "react-native";

type SimgeAdi = React.ComponentProps<typeof MaterialCommunityIcons>["name"];

// Alt çubuk sekmesi için simge üretir: options={{ tabBarIcon: sekmeSimgesi("anchor") }}
export const sekmeSimgesi =
  (ad: SimgeAdi) =>
  ({ color, size }: { color: ColorValue; size: number }) => (
    <MaterialCommunityIcons name={ad} color={color as string} size={size} />
  );
