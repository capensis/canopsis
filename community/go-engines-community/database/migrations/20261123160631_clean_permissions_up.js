let ids = [];
db.permission.aggregate([
    {
        $match: {view: {$ne: null}}
    },
    {
        $lookup: {
            from: "views",
            localField: "view",
            foreignField: "_id",
            as: "view"
        }
    },
    {
        $match: {view: []}
    },
    {
        $project: {_id: 1}
    }
]).forEach(function (doc) {
    ids.push(doc._id);
});

if (ids.length > 0) {
    db.permission.deleteMany({_id: {$in: ids}});
}
