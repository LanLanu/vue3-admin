export const aaa = (type = 1) => {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve([1, 2, 3, 4, 5, 6, 7]);
    }, 1000);
  });
};
