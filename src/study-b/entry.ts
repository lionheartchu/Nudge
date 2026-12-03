// Study B (#12 tool preference, #20 trade-off understanding): its own route, separate from the product and
// from Study A. main.tsx renders the study app here instead of the product (see StudyB.tsx).
export const isStudyBRoute = () => /^\/study-b\/?$/.test(location.pathname);
