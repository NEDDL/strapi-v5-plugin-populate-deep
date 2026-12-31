const isEmpty = (obj) => Object.keys(obj).length === 0;

const deepAssign = (target, source) => {
  for (const key in source) {
    if (Object.prototype.hasOwnProperty.call(source, key)) {
      if (typeof source[key] === "object" && source[key] !== null) {
        if (
          !target[key] ||
          typeof target[key] !== "object" ||
          target[key] === null
        ) {
          target[key] = source[key];
        }
        deepAssign(target[key], source[key]);
      } else if (
        !target[key] ||
        typeof target[key] !== "object" ||
        target[key] === null
      ) {
        target[key] = source[key];
      }
    }
  }
  return target;
};

const getModelPopulationAttributes = (model) => {
  if (model.uid === "plugin::upload.file") {
    const { related, ...attributes } = model.attributes;
    return attributes;
  }

  return model.attributes;
};

// ignore: attribute keys and collection names from the request
// visited: collection names already populated on the current path
const getFullPopulateObject = (modelUid, maxDepth = 20, ignore = [], visited = []) => {
  if (maxDepth <= 1) {
    return true;
  }

  if (modelUid === "admin::user" && strapi
    .plugin("strapi-v5-plugin-populate-deep")
    ?.config("skipCreatorFields")) {
    return undefined;
  }

  const populate = {};
  const model = strapi.getModel(modelUid);
  const path = [...visited, model.collectionName];
  for (const [key, value] of Object.entries(
    getModelPopulationAttributes(model)
  )) {
    if (ignore.includes(key) || value.private === true) continue;
    if (value) {
      if (value.type === "component") {
        populate[key] = getFullPopulateObject(value.component, maxDepth - 1, ignore, path);
      } else if (value.type === "dynamiczone") {
        const dynamicPopulate = value.components.reduce((prev, cur) => {
          const curPopulate = getFullPopulateObject(cur, maxDepth - 1, ignore, path);
          return curPopulate === undefined ? prev : deepAssign(prev, { [cur]: curPopulate });
        }, {});
        populate[key] = isEmpty(dynamicPopulate) ? true : { on: dynamicPopulate };
      } else if (value.type === "relation") {
        if (key === "localizations") {
          populate[key] = true;
        } else {
          const { collectionName } = strapi.getModel(value.target);
          if (path.includes(collectionName) || ignore.includes(collectionName)) {
            populate[key] = true;
            continue;
          }
          const relationPopulate = getFullPopulateObject(
            value.target,
            maxDepth - 1,
            ignore,
            path
          );
          if (relationPopulate) {
            populate[key] = relationPopulate;
          }
        }
      } else if (value.type === "media") {
        populate[key] = true;
      }
    }
  }
  return isEmpty(populate) ? true : { populate };
};

module.exports = {
  getFullPopulateObject,
};
