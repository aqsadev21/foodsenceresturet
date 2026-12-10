export const branches = ["Gulberg, Lahore", "DHA, Lahore"];
export const tables = [4, 2, 6, 4, 8, 4, 2, 6].map((seats, index) => ({
  id: `T-0${index + 1}`,
  seats,
  area: index >= 6 ? "Terrace" : "Main dining",
}));
