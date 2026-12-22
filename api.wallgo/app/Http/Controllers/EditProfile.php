<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class EditProfile extends Controller
{
    public function edit(Request $request)
    {
        if (!Auth::check()) {
            return response()->json([
                'success' => false,
                'message' => 'You need to login first for upload a photo'
            ], 401);
        }

        $user_id = Auth::id();
        $user = User::find($user_id);

        $request->validate([
            'avatar_url' => ['nullable', 'url'],
            'banner_url' => ['nullable', 'url'],
        ]);

        $data = $request->all();

        $birthDate = null;
        if (!empty($data['birth']) && $data['birth'] !== "0000-00-00" && $data['birth'] !== "null") {
            $birthDate = $data['birth'];
        }

        $previousAvatarUrl = $user->avatar_url;
        $previousBannerUrl = $user->banner_url;

        $user->fill($request->only([
            'name',
            'username',
            'email',
            'bio',
            'gender',
            'avatar_url',
            'banner_url',
            'status',
            'phone',
            'type',
            'location',
        ]));

        $user->name = $data['name'];
        $user->username = $data['username'];
        if (!empty($data['email']) && $data['email'] !== $user->email) {
            $email_exist = User::where('email', $data['email'])->where('id', '!=', $user->id)->first();
            if ($email_exist) {
                return response()->json([
                    'success' => false,
                    'message' => 'Email already exists'
                ]);
            }
            $user->email = $data['email'];
        }
        $user->bio = $data['bio'];
        $user->status = $data['status'];
        $user->gender = $data['gender'];
        $user->location = $data['location'];
        $user->avatar_url = $data['avatar_url'] ?? $user->avatar_url;
        $user->banner_url = $data['banner_url'] ?? $user->banner_url;
        $user->birth = $birthDate;


        if ($user->isDirty()) {
            $user->save();

            $cloudinaryName = config('services.cloudinary.cloud_name');
            $cloudinary = new CloudinaryActions();
            foreach ([
                [$previousAvatarUrl, $user->avatar_url],
                [$previousBannerUrl, $user->banner_url],
            ] as [$oldUrl, $newUrl]) {
                $oldPath = $oldUrl ? parse_url($oldUrl, PHP_URL_PATH) : null;
                if (
                    $oldUrl &&
                    $oldUrl !== $newUrl &&
                    parse_url($oldUrl, PHP_URL_HOST) === 'res.cloudinary.com' &&
                    str_starts_with($oldPath ?: '', "/{$cloudinaryName}/image/upload/")
                ) {
                    $cloudinary->destroy($oldUrl);
                }
            }

            return response()->json([
                'success' => true,
                'message' => 'Updated profile successfully'
            ]);
        } else {
            return response()->json([
                'success' => false,
                'message' => 'No updated detected'
            ]);
        }
    }
}
