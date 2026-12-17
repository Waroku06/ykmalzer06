importScripts('core.js', 'model.js');
self.onmessage = ({ data: { hand, route } }) => {
  try {
    self.postMessage({ result: HandModel.analyze(hand, route) });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
