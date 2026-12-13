const loadAsset = window.fetch.bind(window);
window.requests = [];
window.fetch = path => {
    window.requests.push(path);
    if (path !== "/shell/start/florence.json") throw Error("External request on startup");
    return loadAsset("/files/component/mr-map/android/offline/florence.json");
};
