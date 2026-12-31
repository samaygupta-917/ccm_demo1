// Render wrapper that refreshes the header after each render.

const renderBeforeActions = render;
render = function () {
  renderBeforeActions();
  updateHeader();
};
