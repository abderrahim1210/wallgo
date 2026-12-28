<?php

namespace App\Http\Controllers;

use App\Models\Group;
use App\Models\GroupQuestion;
use App\Models\Page;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;

class UpdatePageGroup extends Controller
{
    public function update(Request $request, string $id)
    {
        if (!Auth::check()) {
            return response()->json([
                'success' => false,
                'message' => 'You need to login first for upload a photo'
            ], 401);
        }

        $user_id = Auth::id();

        $obj = null;
        switch ($request->type) {
            case 'pages':
                $obj = Page::find($id);
                if (!$obj) return response()->json(['success' => false, 'message' => "Page by id $id not found"]);
                break;
            case 'groups':
                $obj = Group::find($id);
                if (!$obj) return response()->json(['success' => false, 'message' => "Group by id $id not found"]);
                break;
        }
        if (!$obj) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch the object'
            ], 500);
        }

        if ($obj->owner_id !== $user_id) {
            return response()->json([
                'success' => false,
                'message' => "You don't have a permission for edit this page"
            ]);
        }

        $cloudinaryUrlPrefix = 'https://res.cloudinary.com/' . config('services.cloudinary.cloud_name') . '/image/upload/';
        $request->validate([
            'name' => ['nullable', 'string', 'max:155'],
            'description' => ['nullable', 'string', 'max:355'],
            'logo_url' => ['nullable', 'url', 'starts_with:' . $cloudinaryUrlPrefix],
            'banner_url' => ['nullable', 'url', 'starts_with:' . $cloudinaryUrlPrefix],
            'category' => ['nullable', 'string'],
            'visibility' => ['nullable', 'string', 'in:public,private'],
            'question' => ['nullable', 'string']
        ]);
        try {
            $previousLogoUrl = $obj->logo_url;
            $previousBannerUrl = $obj->banner_url;

            $obj->fill($request->only([
                'name',
                'description',
                'category',
                'visibility',
                'question',
                'logo_url',
                'banner_url',
            ]));

            if ($request->filled('name')) {
                $obj->name = $request->name;
            }

            if ($request->has('description')) {
                $obj->description = $request->description;
            }

            if ($request->filled('category')) {
                $obj->category = $request->category;
            }

            if ($request->filled('visibility')) {
                $obj->visibility = $request->visibility;
            }

            $isUpdated = false;
            if ($obj->isDirty()) {
                $obj->save();
                $isUpdated = true;
                $cloudinary = new \App\Http\Controllers\CloudinaryActions();
                $cloudinary->destroyIfReplaced($previousLogoUrl, $obj->logo_url);
                $cloudinary->destroyIfReplaced($previousBannerUrl, $obj->banner_url);
            }
            if ((string) $request->type === 'groups' && $request->has('question')) {
                $row = GroupQuestion::where('group_id', $obj->id)->first();
                $questionText = trim($request->question);
                if ($row) {
                    if (empty($questionText)) {
                        $row->delete();
                        $isUpdated = true;
                    } else {
                        if ($row->question !== $questionText) {
                            $row->update([
                                'question' => trim($request->question)
                            ]);
                            $isUpdated = true;
                        }
                    }
                } else {
                    if (!empty($questionText)) {
                        GroupQuestion::create([
                            'group_id' => $obj->id,
                            'question' => trim($request->question)
                        ]);
                        $isUpdated = true;
                    }
                }
            }

            if ($isUpdated) {
                return response()->json([
                    'success' => true,
                    'message' => 'Updated successfully'
                ]);
            } else {
                return response()->json([
                    'success' => false,
                    'message' => 'No updates change it'
                ]);
            }
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed : ' . $e->getMessage()
            ]);
        }
    }

    public function incrementView(int $id): JsonResponse
    {
        $page = Page::findOrFail($id);
        $userId = Auth::id();

        if (!$userId || (int) $page->owner_id === (int) $userId) {
            return response()->json(['success' => false]);
        }

        if (Cache::add("page_view:{$page->id}:{$userId}", 1, now()->addDay())) {
            $page->increment('views_count');
        }

        return response()->json(['success' => true]);
    }
}
