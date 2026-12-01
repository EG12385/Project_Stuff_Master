import Notification from "../models/notification.js";

const toApi = (n) => ({ id: n._id, kind: n.kind, title: n.title, body: n.body, link: n.link, fromName: n.fromName, read: !!n.readAt, createdAt: n.createdAt });

// The bell: the latest 30 for the signed-in user plus how many are unread.
const getMine = async (req, res) => {
  try {
    const [items, unread] = await Promise.all([
      Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(30).lean(),
      Notification.countDocuments({ user: req.user._id, readAt: null }),
    ]);
    res.status(200).json({ unread, items: items.map(toApi) });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const markRead = async (req, res) => {
  try {
    await Notification.updateOne({ _id: req.params.id, user: req.user._id, readAt: null }, { $set: { readAt: new Date() } });
    res.status(200).json({ ok: true });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const markAllRead = async (req, res) => {
  try {
    await Notification.updateMany({ user: req.user._id, readAt: null }, { $set: { readAt: new Date() } });
    res.status(200).json({ ok: true });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export { getMine, markRead, markAllRead };
