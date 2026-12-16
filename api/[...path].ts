import type { IncomingMessage, ServerResponse } from "node:http";
import { getApp } from "../backend/src/bootstrap.js";

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const { app } = await getApp();

  await new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      res.off("finish", onDone);
      res.off("close", onDone);
      res.off("error", onError);
    };
    const onDone = () => {
      cleanup();
      resolve();
    };
    const onError = (err: Error) => {
      cleanup();
      reject(err);
    };

    res.once("finish", onDone);
    res.once("close", onDone);
    res.once("error", onError);

    app(
      req as unknown as Parameters<typeof app>[0],
      res as unknown as Parameters<typeof app>[1]
    );
  });
}
