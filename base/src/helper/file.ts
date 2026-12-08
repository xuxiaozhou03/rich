export const saveToFile = async (filePath: string, data: any) => {
  const fs = await import("fs");
  return new Promise<void>((resolve, reject) => {
    fs.writeFile(
      "./src/source/" + filePath,
      JSON.stringify(data, null, 2),
      (err) => {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      },
    );
  });
};

export const readFromFile = async (filePath: string) => {
  const fs = await import("fs");
  return new Promise<any>((resolve, reject) => {
    fs.readFile(filePath, "utf-8", (err, data) => {
      if (err) {
        reject(err);
      } else {
        try {
          const parsedData = JSON.parse(data);
          resolve(parsedData);
        } catch (parseErr) {
          reject(parseErr);
        }
      }
    });
  });
};
