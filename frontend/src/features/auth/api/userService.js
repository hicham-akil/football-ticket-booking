import { patch } from "../../../shared/api/services.js";

export const profilePath = "/users/me";

export const updateProfile = (data) => patch(profilePath, data);
