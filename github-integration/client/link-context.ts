import { createContext } from "react";
import { openExternalUrl } from "./web";

export const ReplyLink = createContext(openExternalUrl);
