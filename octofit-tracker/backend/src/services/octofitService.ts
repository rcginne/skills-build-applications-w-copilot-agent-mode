import mongoose from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

function httpError(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

function asRecord(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  return input as Record<string, unknown>;
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  const body = asRecord(input);
  const userId = typeof body.userId === 'string' ? body.userId : '';
  const teamId = typeof body.teamId === 'string' ? body.teamId : '';
  const type = typeof body.type === 'string' ? body.type.trim() : '';
  const minutes = typeof body.minutes === 'number' ? body.minutes : Number(body.minutes);
  if (!mongoose.isValidObjectId(userId) || !mongoose.isValidObjectId(teamId) || !type || !Number.isFinite(minutes) || minutes < 1) {
    throw httpError(400, 'A valid userId, teamId, type, and minutes are required');
  }
  const [user, team] = await Promise.all([User.findById(userId), Team.findById(teamId)]);
  if (!user || !team) throw httpError(404, 'User or team not found');
  const activity = await Activity.create({
    user: user._id,
    team: team._id,
    type,
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
  return activity.toObject();
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  const body = asRecord(input);
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const mascot = typeof body.mascot === 'string' ? body.mascot.trim() : '';
  if (!name) throw httpError(400, 'Team name is required');
  const rawMembers = Array.isArray(body.members) ? body.members : [];
  const memberIds = rawMembers.filter((id): id is string => typeof id === 'string' && mongoose.isValidObjectId(id));
  if (memberIds.length !== rawMembers.length) throw httpError(400, 'Team members must contain valid user IDs');
  if (memberIds.length) {
    const foundCount = await User.countDocuments({ _id: { $in: memberIds } });
    if (foundCount !== memberIds.length) throw httpError(404, 'One or more team members were not found');
  }
  const team = await Team.create({ name, mascot, members: memberIds });
  if (memberIds.length) await User.updateMany({ _id: { $in: memberIds } }, { $set: { team: team._id } });
  return team.toObject();
}

export async function getLeaderboard() {
  const teams = await Team.find().lean();
  const activities = await Activity.find().lean();
  const totals = new Map<string, number>();
  for (const activity of activities) {
    const teamId = activity.team.toString();
    totals.set(teamId, (totals.get(teamId) ?? 0) + activity.points);
  }
  return teams
    .map((team) => ({ teamName: team.name, totalPoints: totals.get(team._id.toString()) ?? 0 }))
    .sort((a, b) => b.totalPoints - a.totalPoints || a.teamName.localeCompare(b.teamName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail.trim().toLowerCase() });
  if (!user) throw httpError(404, 'User not found');
  const recent = await Activity.find({ user: user._id }).sort({ occurredAt: -1 }).limit(5).lean();
  const recentTypes = recent.map((activity) => activity.type.toLowerCase());
  const typeToFocus: Record<string, string> = { run: 'endurance', cycle: 'endurance', walk: 'mobility', strength: 'strength' };
  const goals = [user.fitnessGoal.toLowerCase(), ...recentTypes.map((type) => typeToFocus[type]).filter(Boolean)];
  for (const focus of goals) {
    const workout = await Workout.findOne({ focus: { $regex: `^${focus}$`, $options: 'i' } }).sort({ minutes: 1 }).lean();
    if (workout) {
      return [{ ...workout, reason: `Recommended for ${focus} based on your goal or recent ${recentTypes[0] ?? 'activity'} activity.` }];
    }
  }
  const fallback = await Workout.find().sort({ minutes: 1 }).lean();
  return fallback.map((workout) => ({ ...workout, reason: `Recommended based on your recent activity pattern${recentTypes[0] ? ` of ${recentTypes[0]}` : ''}.` }));
}

export { User };
